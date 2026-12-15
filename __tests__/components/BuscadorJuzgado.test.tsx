import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import { elegirJuzgado, JUZGADOS, juzgadosState, resetJuzgados } from "../helpers/juzgados";

vi.mock("@/hooks/useJuzgados", () => import("../helpers/juzgados"));

beforeEach(() => resetJuzgados());

describe("BuscadorJuzgado", () => {
    it("busca por partes del nombre y elige", async () => {
        const onChange = vi.fn();
        render(<BuscadorJuzgado value={null} onChange={onChange} error="Requerido" />);
        expect(screen.getByText("Requerido")).toBeInTheDocument();

        await elegirJuzgado(userEvent.setup(), "penal apel");
        expect(onChange).toHaveBeenCalledWith(JUZGADOS[2]);
    });

    it("avisa si no hay coincidencias", async () => {
        render(<BuscadorJuzgado value={null} onChange={vi.fn()} />);
        await userEvent.type(screen.getByLabelText("Buscar juzgado"), "zzz");
        expect(screen.getByText("No se encontraron juzgados")).toBeInTheDocument();
    });

    it("muestra el elegido aunque el catálogo no haya cargado", async () => {
        resetJuzgados({ status: "loading", juzgados: [] });
        render(<BuscadorJuzgado value={5} onChange={vi.fn()} />);
        expect(screen.getByLabelText("Buscar juzgado")).toHaveValue("Juzgado con ID 5");
        await userEvent.click(screen.getByLabelText("Buscar juzgado"));
        expect(screen.getByText("Cargando juzgados...")).toBeInTheDocument();
    });

    it("muestra el error de carga y permite reintentar", async () => {
        resetJuzgados({ status: "error", juzgados: [], error: "Sin conexión" });
        render(<BuscadorJuzgado value={null} onChange={vi.fn()} />);
        expect(screen.getByRole("alert")).toHaveTextContent("Sin conexión");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(juzgadosState.reintentar).toHaveBeenCalled();
    });
});
