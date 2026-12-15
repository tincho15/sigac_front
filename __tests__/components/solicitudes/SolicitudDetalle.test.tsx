import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SolicitudDetalle from "@/components/solicitudes/SolicitudDetalle";
import { resetAuth } from "../../helpers/auth";
import { makeDetalle, makeUser } from "../../helpers/fixtures";
import { navigationState, resetNavigation, router } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));

const getFuncionariosAsignables = vi.hoisted(() => vi.fn());
vi.mock("@/services/users/userService", () => ({ getFuncionariosAsignables }));

const asignarSolicitud = vi.hoisted(() => vi.fn());
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    asignarSolicitud,
}));

const hook = vi.hoisted(() => ({
    solicitud: null as unknown,
    status: "loading",
    error: "",
    reload: vi.fn(),
    refresh: vi.fn(),
}));
vi.mock("@/hooks/useSolicitudDetalle", () => ({ default: () => hook }));

beforeEach(() => {
    resetAuth();
    resetNavigation("/solicitudes/7");
    navigationState.params = { id: "7" };
    Object.assign(hook, { solicitud: null, status: "loading", error: "" });
    hook.reload.mockReset();
    hook.refresh.mockReset().mockResolvedValue(undefined);
    getFuncionariosAsignables.mockReset();
    asignarSolicitud.mockReset();
});

describe("SolicitudDetalle", () => {
    it.each([
        ["loading", () => screen.getByRole("progressbar")],
        ["invalid", () => screen.getByText("El identificador de la solicitud no es válido.")],
        ["not-found", () => screen.getByText("La solicitud #7 no existe.")],
        ["forbidden", () => screen.getByText(/No tenés permisos para ver esta solicitud/)],
    ])("muestra el estado %s", (status, find) => {
        hook.status = status;
        render(<SolicitudDetalle />);
        expect(find()).toBeInTheDocument();
    });

    it("muestra el error y permite reintentar", async () => {
        hook.status = "error";
        const { rerender } = render(<SolicitudDetalle />);
        expect(screen.getByText("No se pudo obtener la solicitud.")).toBeInTheDocument();

        hook.error = "Falló";
        rerender(<SolicitudDetalle />);
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(hook.reload).toHaveBeenCalled();
    });

    it("muestra todos los datos de la solicitud", () => {
        hook.status = "success";
        hook.solicitud = makeDetalle();
        render(<SolicitudDetalle />);

        expect(screen.getByText("Solicitud #7")).toBeInTheDocument();
        expect(screen.getByText("Juzgado Civil")).toBeInTheDocument();
        expect(screen.getByText("En curso")).toBeInTheDocument();
        expect(screen.getByText("juzgado@example.com")).toBeInTheDocument();
        expect(screen.getByText("Pedido de expediente")).toBeInTheDocument();
        expect(screen.getByText("Bruno Díaz")).toBeInTheDocument();
        expect(screen.getByText("Expedientes (1)")).toBeInTheDocument();
        expect(screen.getByText("SS.7.83 · 2020")).toBeInTheDocument();
        expect(screen.getByText("Documentos (1)")).toBeInTheDocument();
        expect(screen.getByText("Oficio")).toBeInTheDocument();
        expect(screen.getByText("Solicitud creada")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Generar testigos" })).toHaveAttribute("href", "/solicitudes/7/testigos");
        expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute("href", "/solicitudes/7/editar");
        expect(screen.getByRole("button", { name: "Reasignar" })).toBeInTheDocument();
    });

    it("muestra los valores vacíos y bloquea los testigos", () => {
        hook.status = "success";
        hook.solicitud = makeDetalle({
            estado: { id_estado: 3, nombre: "Finalizada" },
            fecha_fin: "2026-02-01T00:00:00.000Z",
            observaciones: " ",
            usuario: null,
            email: null,
            asignacion: null,
            expedientes: [],
            documentos: [],
            historial: [],
        });
        resetAuth({ user: makeUser({ rol: { id_rol: 2, nombre: "Funcionario" } }) });
        render(<SolicitudDetalle />);

        expect(screen.queryByText("En curso")).not.toBeInTheDocument();
        expect(screen.getByText("La solicitud no tiene un responsable asignado.")).toBeInTheDocument();
        expect(screen.getByText("No hay expedientes asociados.")).toBeInTheDocument();
        expect(screen.getByText("No hay documentos procesados.")).toBeInTheDocument();
        expect(screen.getByText("No hay movimientos registrados.")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Asignar|Reasignar/ })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Generar testigos" })).toHaveAttribute("aria-disabled", "true");
    });

    it("muestra valores alternativos de expedientes, documentos e historial", () => {
        hook.status = "success";
        const base = makeDetalle();
        hook.solicitud = makeDetalle({
            email: { ...base.email!, asunto: null },
            asignacion: { ...base.asignacion!, asignado: null, asignador: null },
            expedientes: [
                { ...base.expedientes[0], iue: null, ficha: "", nro_archivo: null, observaciones: null, ubicacion: { ...base.expedientes[0].ubicacion!, localizacion: null } },
                { ...base.expedientes[0], id_expediente: 11, ubicacion: null },
            ],
            documentos: [{ ...base.documentos[0], confianza_ocr: null, datos_extraidos: null }],
            historial: [
                { ...base.historial[0], detalle: null, usuario: null },
                { ...base.historial[0], id_historial: 2, accion: "Reasignada" },
            ],
        });
        render(<SolicitudDetalle />);

        expect(screen.getByText("Sin localización · 2020")).toBeInTheDocument();
        expect(screen.getByText("Reasignada")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Reasignar" })).toBeInTheDocument();
    });

    it("bloquea los testigos si no hay expedientes en una solicitud En Proceso", () => {
        hook.status = "success";
        hook.solicitud = makeDetalle({ expedientes: [] });
        render(<SolicitudDetalle />);
        expect(screen.getByRole("link", { name: "Generar testigos" })).toHaveAttribute("aria-disabled", "true");
    });

    it("asigna la solicitud desde el detalle", async () => {
        hook.status = "success";
        hook.solicitud = makeDetalle({ asignacion: null });
        getFuncionariosAsignables.mockResolvedValue([{ id_usuario: 2, nombre: "Bruno", email: "b@x.com" }]);
        asignarSolicitud.mockResolvedValueOnce({
            id_asignacion: 1,
            id_solicitud: 7,
            fecha_asignacion: "2026-01-01",
            asignado: { id_usuario: 2, nombre: "Bruno" },
        });
        const user = userEvent.setup();
        render(<SolicitudDetalle />);

        await user.click(screen.getByRole("button", { name: "Asignar" }));
        await user.click(await screen.findByRole("button", { name: "Cancelar" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        await user.click(screen.getByRole("button", { name: "Asignar" }));
        await user.click(await screen.findByLabelText("Funcionario"));
        await user.click(await screen.findByText("b@x.com"));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Asignar" }));

        expect(await screen.findByText("Solicitud asignada a Bruno.")).toBeInTheDocument();
        expect(hook.refresh).toHaveBeenCalled();
        await user.click(within(screen.getByRole("alert")).getByRole("button", { name: /close/i }));
        await waitFor(() => expect(screen.queryByText("Solicitud asignada a Bruno.")).not.toBeInTheDocument());
    });

    it("muestra el aviso de cambios guardados y lo cierra", async () => {
        navigationState.search = "guardado=1";
        hook.status = "loading";
        render(<SolicitudDetalle />);
        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent("Cambios guardados");
        await userEvent.click(within(alert).getByRole("button", { name: /close/i }));
        expect(router.replace).toHaveBeenCalledWith("/solicitudes/7");
    });
});
