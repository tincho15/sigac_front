import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NuevaSolicitudForm from "@/components/solicitudes/NuevaSolicitudForm";
import { resetAuth } from "../../helpers/auth";
import { elegirJuzgado, getSelects } from "../../helpers/juzgados";
import { resetNavigation, router } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));
vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

const createSolicitud = vi.hoisted(() => vi.fn());
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    createSolicitud,
}));

beforeEach(() => {
    resetAuth();
    resetNavigation();
    createSolicitud.mockReset();
});

async function completar(user = userEvent.setup()) {
    await user.click(getSelects()[0]);
    await user.click(await screen.findByRole("option", { name: "Desarchivo" }));
    await user.type(screen.getByPlaceholderText(/Quién realiza la solicitud/), "Juzgado 3");
    await user.type(screen.getByPlaceholderText("Observaciones de la solicitud (opcional)"), "Nota");
    await user.type(screen.getByPlaceholderText("2-12345/2024"), "2-1/2024");
    await elegirJuzgado(user, "civil");
    return user;
}

describe("NuevaSolicitudForm", () => {
    it("valida y muestra los errores del expediente", async () => {
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        expect(screen.getByText("Seleccione un tipo")).toBeInTheDocument();
        expect(screen.getByText("Sin datos cargados")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Guardar" }));
        expect(screen.getByText("Por favor, seleccione un tipo de solicitud")).toBeInTheDocument();
        expect(screen.getByText("Revisar datos")).toBeInTheDocument();
        expect(screen.getByText("Indique al menos uno de: IUE, ficha o número de archivo")).toBeInTheDocument();
        expect(createSolicitud).not.toHaveBeenCalled();
    });

    it("registra la solicitud y vuelve al listado", async () => {
        createSolicitud.mockResolvedValueOnce({ id_solicitud: 1 });
        render(<NuevaSolicitudForm />);
        const user = await completar();

        expect(getSelects()[0]).toHaveTextContent("Desarchivo");
        await user.click(screen.getByRole("button", { name: "Guardar" }));

        await waitFor(() => expect(router.push).toHaveBeenCalledWith("/solicitudes"));
        expect(createSolicitud).toHaveBeenCalledWith({
            id_tipo: 2,
            origen: "Juzgado 3",
            observaciones: "Nota",
            expedientes: [
                { iue: "2-1/2024", ficha: undefined, nro_archivo: undefined, id_juzgado: 4, observaciones: undefined },
            ],
        });
        expect(screen.getByRole("button", { name: "Guardando..." })).toBeDisabled();
    });

    it("muestra el error al guardar y permite cerrarlo", async () => {
        createSolicitud.mockRejectedValueOnce(new Error("IUE duplicado"));
        render(<NuevaSolicitudForm />);
        const user = await completar();
        await user.click(screen.getByRole("button", { name: "Guardar" }));

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent("No se pudo guardar la solicitud");
        expect(alert).toHaveTextContent("IUE duplicado");
        await user.click(within(alert).getByRole("button", { name: /close/i }));
        await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
        expect(router.push).not.toHaveBeenCalled();
    });

    it("agrega, pliega y quita expedientes", async () => {
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        await user.type(screen.getByPlaceholderText("Ficha"), "F-1");
        await user.type(screen.getByPlaceholderText("Número de archivo"), "10/2020");
        await user.type(screen.getByPlaceholderText("Observaciones (opcional)"), "obs");

        await user.click(screen.getByRole("button", { name: "Agregar expediente" }));
        expect(screen.getByText("Expedientes (2)")).toBeInTheDocument();
        expect(screen.getByText("Ficha F-1 · Archivo 10/2020")).toBeInTheDocument();

        // Desplegar el primero de nuevo y plegarlo
        await user.click(screen.getByText("Expediente 1"));
        await waitFor(() => expect(screen.getByDisplayValue("F-1")).toBeInTheDocument());
        await user.click(screen.getByText("Expediente 1"));

        await user.click(screen.getByRole("button", { name: "Agregar otro expediente" }));
        expect(screen.getByText("Expedientes (3)")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Quitar expediente 3" }));
        expect(screen.getByText("Expedientes (2)")).toBeInTheDocument();
    });

    it("muestra el error cuando no quedan expedientes", async () => {
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        await user.click(screen.getByRole("button", { name: "Quitar expediente 1" }));
        expect(screen.getByText("No hay expedientes agregados a la solicitud.")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Guardar" }));
        expect(screen.getByText("Agregue al menos un expediente")).toBeInTheDocument();
    });

    it("cancela y tiene los botones de carga automática", async () => {
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        await user.click(screen.getByRole("button", { name: "Cargar por foto" }));
        await user.click(screen.getByRole("button", { name: "Cargar por PDF u ODT" }));
        await user.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(router.push).toHaveBeenCalledWith("/solicitudes");
    });

    it("muestra el máximo de expedientes alcanzado", async () => {
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        const agregar = screen.getByRole("button", { name: "Agregar expediente" });
        for (let i = 1; i < 100; i++) {
            await user.click(agregar);
        }
        expect(screen.getByRole("button", { name: "Máximo de 100 expedientes alcanzado" })).toBeDisabled();
        expect(agregar).toBeDisabled();
    }, 30000);
});
