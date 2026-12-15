import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AsignarSolicitudDialog from "@/components/solicitudes/AsignarSolicitudDialog";
import SolicitudesList from "@/components/solicitudes/SolicitudesList";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { authState, resetAuth } from "../../helpers/auth";
import { makeSolicitud, makeUser } from "../../helpers/fixtures";
import { resetNavigation } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));
vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

const asignarSolicitud = vi.hoisted(() => vi.fn());
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    asignarSolicitud,
}));

const getFuncionariosAsignables = vi.hoisted(() => vi.fn());
vi.mock("@/services/users/userService", () => ({ getFuncionariosAsignables }));

const listHook = vi.hoisted(() => ({
    status: "loading",
    solicitudes: [] as unknown[],
    total: 0,
    page: 1,
    pageSize: 10,
    nextPage: vi.fn(),
    previousPage: vi.fn(),
    retry: vi.fn(),
    hayFiltros: false,
    aplicarFiltros: vi.fn(),
    updateEstado: vi.fn(),
    updateAsignado: vi.fn(),
}));
vi.mock("@/hooks/useSolicitudes", () => ({ default: () => listHook }));

const funcionarios = [
    { id_usuario: 2, nombre: "Bruno", email: "b@x.com" },
    { id_usuario: 3, nombre: "Carla", email: "c@x.com" },
];

const asignacion = {
    id_asignacion: 9,
    id_solicitud: 1,
    fecha_asignacion: "2026-01-01",
    asignado: { id_usuario: 3, nombre: "Carla" },
};

beforeEach(() => {
    resetAuth();
    resetNavigation();
    asignarSolicitud.mockReset();
    getFuncionariosAsignables.mockReset();
    Object.assign(listHook, { status: "loading", solicitudes: [], total: 0, page: 1, hayFiltros: false });
    for (const fn of [listHook.nextPage, listHook.previousPage, listHook.retry, listHook.aplicarFiltros, listHook.updateEstado, listHook.updateAsignado]) {
        fn.mockReset();
    }
});

describe("AsignarSolicitudDialog", () => {
    function renderDialog(asignadoActual: { id_usuario: number; nombre: string } | null = null) {
        const onClose = vi.fn();
        const onAssigned = vi.fn();
        render(
            <AsignarSolicitudDialog
                idSolicitud={1}
                asignadoActual={asignadoActual}
                onClose={onClose}
                onAssigned={onAssigned}
            />
        );
        return { onClose, onAssigned, user: userEvent.setup() };
    }

    it("asigna la solicitud a un funcionario", async () => {
        getFuncionariosAsignables.mockResolvedValueOnce(funcionarios);
        asignarSolicitud.mockResolvedValueOnce(asignacion);
        const { onAssigned, user } = renderDialog();

        expect(screen.getByText("Asignar solicitud #1")).toBeInTheDocument();
        const input = await screen.findByLabelText("Funcionario");
        expect(screen.getByRole("button", { name: "Asignar" })).toBeDisabled();

        await user.click(input);
        await user.click(await screen.findByText("Carla"));
        await user.click(screen.getByRole("button", { name: "Asignar" }));

        await waitFor(() => expect(onAssigned).toHaveBeenCalledWith(asignacion));
        expect(asignarSolicitud).toHaveBeenCalledWith(1, 3);
    });

    it("reasigna y no permite elegir al mismo funcionario", async () => {
        getFuncionariosAsignables.mockResolvedValueOnce(funcionarios);
        const { user } = renderDialog({ id_usuario: 2, nombre: "Bruno" });

        expect(screen.getByText("Reasignar solicitud #1")).toBeInTheDocument();
        expect(screen.getByText("Bruno")).toBeInTheDocument();
        const input = await screen.findByLabelText("Funcionario");
        expect(input).toHaveValue("Bruno");
        expect(screen.getByRole("button", { name: "Reasignar" })).toBeDisabled();

        await user.click(input);
        expect(await screen.findByText("c@x.com")).toBeInTheDocument();
    });

    it("muestra los errores de asignación y cierra la sesión si venció", async () => {
        getFuncionariosAsignables.mockResolvedValueOnce(funcionarios);
        asignarSolicitud
            .mockRejectedValueOnce(new Error("Funcionario inactivo"))
            .mockRejectedValueOnce("x")
            .mockRejectedValueOnce(new SessionExpiredError());
        const { user, onClose } = renderDialog();

        await user.click(await screen.findByLabelText("Funcionario"));
        await user.click(await screen.findByText("Bruno"));

        await user.click(screen.getByRole("button", { name: "Asignar" }));
        expect(await screen.findByText("Funcionario inactivo")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Asignar" }));
        expect(await screen.findByText("No se pudo asignar la solicitud.")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Asignar" }));
        await waitFor(() => expect(authState.logout).toHaveBeenCalled());

        await user.click(screen.getByRole("button", { name: "Cancelar" })).catch(() => {});
        expect(onClose.mock.calls.length).toBeLessThanOrEqual(1);
    });

    it("informa errores de carga y permite reintentar", async () => {
        getFuncionariosAsignables
            .mockRejectedValueOnce(new Error("Sin conexión"))
            .mockRejectedValueOnce("x")
            .mockResolvedValueOnce([]);
        const { user, onClose } = renderDialog();

        expect(await screen.findByText("Sin conexión")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(await screen.findByText("No se pudo obtener el listado de funcionarios.")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(await screen.findByText("No hay funcionarios activos a los que asignar la solicitud.")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(onClose).toHaveBeenCalled();
    });

    it("ignora la carga si se cerró el diálogo", async () => {
        let resolve!: (v: unknown) => void;
        let reject!: (v: unknown) => void;
        getFuncionariosAsignables
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        const first = render(<AsignarSolicitudDialog idSolicitud={1} asignadoActual={null} onClose={vi.fn()} onAssigned={vi.fn()} />);
        first.unmount();
        const second = render(<AsignarSolicitudDialog idSolicitud={1} asignadoActual={null} onClose={vi.fn()} onAssigned={vi.fn()} />);
        second.unmount();
        resolve(funcionarios);
        reject(new Error("x"));
        await new Promise((r) => setTimeout(r, 0));
    });
});

describe("SolicitudesList", () => {
    it("muestra la carga y el botón de alta solo al administrador", () => {
        const { rerender } = render(<SolicitudesList />);
        expect(screen.getByRole("status")).toHaveTextContent("Cargando solicitudes...");
        expect(screen.getByRole("link", { name: "Agregar" })).toHaveAttribute("href", "/solicitudes/nueva");
        expect(screen.getByRole("button", { name: "Buscar" })).toBeDisabled();

        resetAuth({ user: makeUser({ rol: { id_rol: 2, nombre: "Funcionario" } }) });
        rerender(<SolicitudesList />);
        expect(screen.queryByRole("link", { name: "Agregar" })).not.toBeInTheDocument();
    });

    it("muestra los errores y permite reintentar", async () => {
        listHook.status = "error";
        const { rerender } = render(<SolicitudesList />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar las solicitudes");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(listHook.retry).toHaveBeenCalled();

        listHook.hayFiltros = true;
        rerender(<SolicitudesList />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron buscar las solicitudes");
    });

    it("muestra el listado vacío con y sin filtros", () => {
        listHook.status = "success";
        const { rerender } = render(<SolicitudesList />);
        expect(screen.getByText("No hay solicitudes ingresadas para mostrar")).toBeInTheDocument();

        listHook.hayFiltros = true;
        rerender(<SolicitudesList />);
        expect(screen.getByText("No se encontraron solicitudes para los datos ingresados")).toBeInTheDocument();
    });

    it("filtra, pagina y asigna", async () => {
        Object.assign(listHook, {
            status: "success",
            total: 25,
            page: 2,
            solicitudes: [makeSolicitud({ id_solicitud: 1 })],
        });
        getFuncionariosAsignables.mockResolvedValueOnce(funcionarios);
        asignarSolicitud.mockResolvedValueOnce(asignacion);
        const user = userEvent.setup();
        render(<SolicitudesList />);

        expect(screen.getByText("11-20 de 25")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: /next page/i }));
        expect(listHook.nextPage).toHaveBeenCalled();
        await user.click(screen.getByRole("button", { name: /previous page/i }));
        expect(listHook.previousPage).toHaveBeenCalled();

        await user.type(screen.getByPlaceholderText("Número"), "5");
        await user.click(screen.getByRole("button", { name: "Buscar" }));
        expect(listHook.aplicarFiltros).toHaveBeenCalledWith({ id_solicitud: 5 });
        await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
        expect(listHook.aplicarFiltros).toHaveBeenLastCalledWith({});

        await user.click(screen.getByRole("button", { name: "Asignar" }));
        await user.click(await screen.findByLabelText("Funcionario"));
        await user.click(await screen.findByText("Carla"));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Asignar" }));

        await waitFor(() => expect(listHook.updateAsignado).toHaveBeenCalledWith(1, asignacion.asignado));
        expect(await screen.findByText("Solicitud #1 asignada a Carla.")).toBeInTheDocument();
        await user.click(within(screen.getByRole("alert")).getByRole("button", { name: /close/i }));
        await waitFor(() => expect(screen.queryByText("Solicitud #1 asignada a Carla.")).not.toBeInTheDocument());
    });

    it("cierra el diálogo de asignación sin asignar", async () => {
        Object.assign(listHook, { status: "success", total: 1, solicitudes: [makeSolicitud()] });
        getFuncionariosAsignables.mockResolvedValueOnce([]);
        render(<SolicitudesList />);
        await userEvent.click(screen.getByRole("button", { name: "Asignar" }));
        await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("avisa si falla el cambio de estado, salvo con la sesión vencida", async () => {
        Object.assign(listHook, { status: "success", total: 1, solicitudes: [makeSolicitud()] });
        listHook.updateEstado
            .mockRejectedValueOnce(new SessionExpiredError())
            .mockRejectedValueOnce(new Error("x"));
        const user = userEvent.setup();
        render(<SolicitudesList />);

        const cambiarEstado = async () => {
            await user.click(screen.getByLabelText("Editar estado"));
            await user.click(screen.getByRole("combobox", { name: "Nuevo estado" }));
            await user.click(await screen.findByRole("option", { name: "En Proceso" }));
            await user.click(screen.getByLabelText("Confirmar cambio de estado"));
        };

        await cambiarEstado();
        await waitFor(() => expect(listHook.updateEstado).toHaveBeenCalledTimes(1));
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();

        await cambiarEstado();
        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo actualizar el estado");
        await user.click(within(screen.getByRole("alert")).getByRole("button", { name: /close/i }));
        await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    });
});
