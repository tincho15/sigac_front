import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TestigosSolicitud from "@/components/solicitudes/TestigosSolicitud";
import { SolicitudServiceError } from "@/services/solicitudes/solicitudService";
import { resetAuth } from "../../helpers/auth";
import { makeTestigo } from "../../helpers/fixtures";
import { navigationState, resetNavigation } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));

const getTestigos = vi.hoisted(() => vi.fn());
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    getTestigos,
}));

beforeEach(() => {
    resetAuth();
    resetNavigation("/solicitudes/7/testigos");
    navigationState.params = { id: "7" };
    getTestigos.mockReset();
});

// Las hojas impresas repiten los datos: se buscan dentro de cada <article>
const hojas = () => document.querySelectorAll("article");

describe("TestigosSolicitud", () => {
    it.each([
        [400, "El identificador de la solicitud no es válido."],
        [403, "No tenés permisos para generar los testigos"],
        [404, "La solicitud #7 no existe."],
        [409, "Solo se pueden generar testigos de una solicitud En Proceso"],
    ])("con HTTP %i muestra el aviso", async (status, message) => {
        getTestigos.mockRejectedValueOnce(new SolicitudServiceError("x", status));
        render(<TestigosSolicitud />);
        expect(await screen.findByText(new RegExp(message))).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Imprimir" })).toBeDisabled();
    });

    it("muestra el error y permite reintentar", async () => {
        getTestigos.mockRejectedValueOnce(new SolicitudServiceError("", 500)).mockResolvedValueOnce([]);
        render(<TestigosSolicitud />);
        expect(await screen.findByText("No se pudieron generar los testigos.")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(await screen.findByText(/no hay testigos para generar/)).toBeInTheDocument();
    });

    it("muestra la carga", () => {
        getTestigos.mockReturnValueOnce(new Promise(() => {}));
        render(<TestigosSolicitud />);
        expect(screen.getByRole("progressbar")).toBeInTheDocument();
    });

    it("permite corregir, imprimir y restablecer los testigos", async () => {
        getTestigos.mockResolvedValueOnce([
            makeTestigo(),
            makeTestigo({
                expediente: { id_expediente: 11, iue: null, ficha: null, nro_archivo: null },
                ubicaciones: [],
                solicitud: { ...makeTestigo().solicitud, id_solicitud: 0 },
            }),
        ]);
        const print = vi.fn();
        vi.stubGlobal("print", print);
        const user = userEvent.setup();
        render(<TestigosSolicitud />);

        expect(await screen.findByText("Testigo 1 de 2")).toBeInTheDocument();
        expect(hojas()).toHaveLength(2);
        const [hoja1, hoja2] = hojas();
        expect(hoja1).toHaveTextContent("2-12345/2024 / F-1");
        expect(hoja1).toHaveTextContent("SS.7.83 · SubSuelo · Civil");
        expect(hoja2).toHaveTextContent("Ubicación:—");

        await user.click(screen.getByRole("button", { name: "Imprimir" }));
        expect(print).toHaveBeenCalled();

        // Editor del primer testigo
        const primero = document.querySelector("section") as HTMLElement;

        const iue = within(primero).getByLabelText("IUE");
        await user.clear(iue);
        await user.type(iue, "9-9/2020");
        expect(hojas()[0]).toHaveTextContent("9-9/2020");

        await user.type(within(primero).getAllByLabelText("Sector")[0], " Norte");
        expect(hojas()[0]).toHaveTextContent("SubSuelo Norte");

        await user.click(within(primero).getByRole("button", { name: "Agregar ubicación" }));
        expect(within(primero).getByText("Ubicaciones (2)")).toBeInTheDocument();
        await user.click(within(primero).getByLabelText("Quitar ubicación 1"));
        expect(within(primero).getByText("Ubicaciones (1)")).toBeInTheDocument();

        await user.type(within(primero).getByLabelText(/Observaciones \(en blanco/), "Retira Ana");
        expect(hojas()[0]).toHaveTextContent("Retira Ana");

        await user.click(within(primero).getByRole("button", { name: "Restablecer" }));
        expect(within(primero).queryByRole("button", { name: "Restablecer" })).not.toBeInTheDocument();
        expect(within(primero).getByLabelText("IUE")).toHaveValue("2-12345/2024");
    });

    it("deja valores vacíos en la hoja cuando se borran los datos", async () => {
        getTestigos.mockResolvedValueOnce([makeTestigo()]);
        render(<TestigosSolicitud />);
        await screen.findByText("Testigo 1 de 1");

        const section = document.querySelector("section") as HTMLElement;
        for (const label of ["IUE", "Ficha", "Nº archivo", "Juzgado", "Nº de solicitud", "Tipo", "Origen", "Fecha de inicio", "Fecha", "Funcionario que retira"]) {
            fireEvent.change(within(section).getByLabelText(label), { target: { value: "" } });
        }
        for (const label of ["Localización", "Sector", "Materia"]) {
            fireEvent.change(within(section).getByLabelText(label), { target: { value: "" } });
        }

        const hoja = hojas()[0];
        expect(hoja).toHaveTextContent("IUE / Ficha:—");
        expect(hoja).toHaveTextContent("Datos de solicitud:—");
        expect(hoja).toHaveTextContent("Ubicación:—");
        expect(hoja).toHaveTextContent("Funcionario que retira:—");
    });
});
