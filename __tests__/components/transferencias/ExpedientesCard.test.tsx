import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ExpedientesCard from "@/components/transferencias/ExpedientesCard";
import { emptyFila, validarFilas, type FilaExpediente } from "@/lib/transferencias/transferenciaForm";

const makeFilas = (cantidad: number): FilaExpediente[] =>
    Array.from({ length: cantidad }, (_, i) => ({ ...emptyFila(), ficha: `F-${i + 1}` }));

function props(filas: FilaExpediente[]) {
    return {
        filas,
        errores: validarFilas(filas),
        disabled: false,
        onChange: vi.fn(),
        onAgregar: vi.fn(),
        onQuitar: vi.fn(),
    };
}

const numeros = () =>
    screen.getAllByRole("button", { name: /^Quitar expediente/ }).map((boton) =>
        Number(boton.getAttribute("aria-label")!.replace(/\D/g, ""))
    );

describe("ExpedientesCard", () => {
    it("muestra el error general y no ofrece el filtro si no hay nada marcado", () => {
        render(<ExpedientesCard {...props([])} errorGeneral="Falta un expediente" />);
        expect(screen.getByText("Falta un expediente")).toBeInTheDocument();
        expect(screen.getByText("No hay expedientes marcados para revisar.")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Ver/ })).not.toBeInTheDocument();
    });

    it("filtra los marcados y los mantiene mientras se corrigen", async () => {
        const filas = makeFilas(4);
        filas[1] = { ...filas[1], ficha: "" };
        filas[2] = { ...filas[2], erroresServidor: ["Ya está registrado"] };
        filas[3] = { ...filas[3], avisos: ["Dudoso"] };
        const { rerender } = render(<ExpedientesCard {...props(filas)} />);
        expect(screen.getByText("Para revisar: 3. Con errores: 2.")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Ver solo los marcados" }));
        expect(numeros()).toEqual([2, 3, 4]);

        // Ya sin errores, sigue a la vista
        const corregidas = filas.map((fila, i) => (i === 1 ? { ...fila, ficha: "F-2" } : fila));
        rerender(<ExpedientesCard {...props(corregidas)} />);
        expect(numeros()).toEqual([2, 3, 4]);

        await userEvent.click(screen.getByRole("button", { name: "Ver todos" }));
        expect(numeros()).toEqual([1, 2, 3, 4]);
    });

    it("pagina, y ajusta la página al agregar o quitar", async () => {
        const iniciales = props(makeFilas(51));
        const { rerender } = render(<ExpedientesCard {...iniciales} />);
        expect(screen.getByText("1–50 de 51")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Página siguiente" }));
        expect(numeros()).toEqual([51]);
        await userEvent.click(screen.getByRole("button", { name: "Página anterior" }));
        expect(numeros()).toHaveLength(50);

        // Al agregar va a la página de la fila nueva
        await userEvent.click(screen.getByRole("button", { name: "Agregar expediente" }));
        expect(iniciales.onAgregar).toHaveBeenCalled();
        expect(numeros()).toEqual([51]);

        // Al quitar la única fila de la última página vuelve a la anterior
        await userEvent.click(screen.getByRole("button", { name: "Quitar expediente 51" }));
        expect(iniciales.onQuitar).toHaveBeenCalledWith(iniciales.filas[50].key);
        rerender(<ExpedientesCard {...iniciales} filas={iniciales.filas.slice(0, 50)} />);
        expect(numeros()).toHaveLength(50);
    });
});
