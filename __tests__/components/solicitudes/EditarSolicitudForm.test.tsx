import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EditarSolicitudForm from "@/components/solicitudes/EditarSolicitudForm";
import { EMPTY_ERRORS, emptyExpediente } from "@/lib/solicitudes/solicitudForm";
import { makeDetalle } from "../../helpers/fixtures";
import { elegirJuzgado, getSelects } from "../../helpers/juzgados";
import { navigationState, resetNavigation, router } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

const expediente = { ...emptyExpediente(), id_expediente: 10, ubicacion: "SS.7.83, año 2020", iue: "2-1/2024", id_juzgado: "5" };

const hook = vi.hoisted(() => ({
    status: "loading",
    loadError: "",
    solicitud: null as unknown,
    formData: { id_tipo: 1, origen: "Juzgado", observaciones: "" } as { id_tipo: number | ""; origen: string; observaciones: string },
    expedientes: [] as unknown[],
    expandedKey: null as number | null,
    idEstado: 2 as number | null,
    datosEditables: true,
    errors: { solicitud: {}, expedientes: {} } as unknown,
    isSubmitting: false,
    submitError: null as { titulo: string; detalle?: string } | null,
    handleChange: vi.fn(),
    handleEstadoChange: vi.fn(),
    handleExpedienteChange: vi.fn(),
    addExpediente: vi.fn(),
    toggleExpediente: vi.fn(),
    removeExpediente: vi.fn(),
    handleSubmit: vi.fn(),
    clearSubmitError: vi.fn(),
    reload: vi.fn(),
}));
vi.mock("@/hooks/useEditarSolicitudForm", () => ({ default: () => hook }));

beforeEach(() => {
    resetNavigation("/solicitudes/7/editar");
    navigationState.params = { id: "7" };
    Object.assign(hook, {
        status: "ready",
        loadError: "",
        solicitud: makeDetalle(),
        formData: { id_tipo: 1, origen: "Juzgado", observaciones: "" },
        expedientes: [expediente],
        expandedKey: expediente.key,
        idEstado: 2,
        datosEditables: true,
        errors: EMPTY_ERRORS,
        isSubmitting: false,
        submitError: null,
    });
    for (const value of Object.values(hook)) {
        if (typeof value === "function" && "mockReset" in value) (value as ReturnType<typeof vi.fn>).mockReset();
    }
});

describe("EditarSolicitudForm", () => {
    it.each([
        ["loading", () => screen.getByRole("progressbar")],
        ["invalid", () => screen.getByText("El identificador de la solicitud no es válido.")],
        ["not-found", () => screen.getByText("La solicitud #7 no existe.")],
        ["forbidden", () => screen.getByText(/No tenés permisos para modificar/)],
    ])("muestra el estado %s", (status, find) => {
        hook.status = status;
        render(<EditarSolicitudForm />);
        expect(find()).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Volver al detalle" })).toHaveAttribute("href", "/solicitudes/7");
    });

    it("muestra el error de carga y permite reintentar", async () => {
        hook.status = "error";
        const { rerender } = render(<EditarSolicitudForm />);
        expect(screen.getByText("No se pudo obtener la solicitud.")).toBeInTheDocument();
        hook.loadError = "Falló";
        rerender(<EditarSolicitudForm />);
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(hook.reload).toHaveBeenCalled();
    });

    it("muestra el formulario con los datos del expediente registrado", async () => {
        render(<EditarSolicitudForm />);
        expect(screen.getByText("Editar solicitud #7")).toBeInTheDocument();
        expect(screen.getByText(/Ubicación: SS.7.83, año 2020/)).toBeInTheDocument();

        await userEvent.type(screen.getByPlaceholderText(/Quién realiza/), "x");
        expect(hook.handleChange).toHaveBeenCalledWith("origen", "Juzgadox");
        await userEvent.type(screen.getByPlaceholderText("Ficha"), "F");
        expect(hook.handleExpedienteChange).toHaveBeenCalledWith(expediente.key, "ficha", "F");
        await userEvent.type(screen.getByPlaceholderText("Observaciones (opcional)"), "o");
        expect(hook.handleExpedienteChange).toHaveBeenCalledWith(expediente.key, "observaciones", "o");

        expect(screen.getByLabelText("Buscar juzgado")).toHaveValue("Juzgado Letrado de Paz");
        await userEvent.clear(screen.getByLabelText("Buscar juzgado"));
        expect(hook.handleExpedienteChange).toHaveBeenCalledWith(expediente.key, "id_juzgado", "");
        await elegirJuzgado(userEvent.setup(), "apel penal");
        expect(hook.handleExpedienteChange).toHaveBeenCalledWith(expediente.key, "id_juzgado", "6");

        const [estado, tipo] = getSelects();
        await userEvent.click(estado);
        await userEvent.click(await screen.findByRole("option", { name: "Finalizada" }));
        expect(hook.handleEstadoChange).toHaveBeenCalledWith(3);

        await userEvent.click(tipo);
        await userEvent.click(await screen.findByRole("option", { name: "Desarchivo" }));
        expect(hook.handleChange).toHaveBeenCalledWith("id_tipo", 2);

        await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(router.push).toHaveBeenCalledWith("/solicitudes/7");
    });

    it("informa que los datos de una solicitud cerrada no se pueden editar", () => {
        hook.datosEditables = false;
        hook.solicitud = makeDetalle({ estado: { id_estado: 3, nombre: "Finalizada" } });
        hook.idEstado = null;
        render(<EditarSolicitudForm />);
        expect(screen.getByText(/La solicitud está finalizada/)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/Quién realiza/)).toBeDisabled();
    });

    it.each([
        ["saved", "/solicitudes/7?guardado=1"],
        ["unchanged", "/solicitudes/7"],
    ])("al guardar con resultado %s redirige a %s", async (result, path) => {
        hook.handleSubmit.mockResolvedValueOnce(result);
        render(<EditarSolicitudForm />);
        await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
        await waitFor(() => expect(router.push).toHaveBeenCalledWith(path));
    });

    it("no redirige si el guardado falló", async () => {
        hook.handleSubmit.mockResolvedValueOnce(null);
        render(<EditarSolicitudForm />);
        await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
        await waitFor(() => expect(hook.handleSubmit).toHaveBeenCalled());
        expect(router.push).not.toHaveBeenCalled();
    });

    it("muestra el estado de guardado", () => {
        hook.isSubmitting = true;
        render(<EditarSolicitudForm />);
        expect(screen.getByRole("button", { name: "Guardando..." })).toBeDisabled();
    });

    it("muestra el error de guardado con y sin detalle", async () => {
        hook.submitError = { titulo: "No se pudieron guardar los cambios", detalle: "Origen inválido" };
        const { rerender } = render(<EditarSolicitudForm />);
        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent("Origen inválido");
        await userEvent.click(within(alert).getByRole("button", { name: /close/i }));
        expect(hook.clearSubmitError).toHaveBeenCalled();

        hook.submitError = { titulo: "Error genérico" };
        rerender(<EditarSolicitudForm />);
        expect(screen.getByRole("alert")).toHaveTextContent("Error genérico");
    });

    it("muestra los errores del expediente plegado", async () => {
        hook.expandedKey = null;
        hook.errors = { solicitud: {}, expedientes: { [expediente.key]: { iue: "Formato inválido" } } };
        render(<EditarSolicitudForm />);
        expect(screen.getByText("Revisar datos")).toBeInTheDocument();
        expect(screen.getByText("IUE 2-1/2024 · Juzgado Letrado de Paz")).toBeInTheDocument();
        await userEvent.click(screen.getByText("Expediente 1"));
        expect(hook.toggleExpediente).toHaveBeenCalledWith(expediente.key, true);
    });
});
