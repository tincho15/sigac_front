import { describe, expect, it } from "vitest";
import { armarFilas } from "@/lib/metricas/porFuncionario";
import { describirRango, formatFecha, hayRango } from "@/lib/metricas/rango";
import type { MetricasUsuario } from "@/services/users/userService";

describe("rango", () => {
    it("formatea YYYY-MM-DD como DD/MM/YYYY", () => {
        expect(formatFecha("2026-03-09")).toBe("09/03/2026");
    });

    it("describe un rango cerrado", () => {
        expect(describirRango({ fecha_desde: "2026-01-01", fecha_hasta: "2026-01-31" })).toBe(
            "Solicitudes creadas entre el 01/01/2026 y el 31/01/2026"
        );
    });

    it("describe un rango abierto por cada extremo", () => {
        expect(describirRango({ fecha_desde: "2026-01-01", fecha_hasta: null })).toBe(
            "Solicitudes creadas desde el 01/01/2026"
        );
        expect(describirRango({ fecha_hasta: "2026-01-31" })).toBe(
            "Solicitudes creadas hasta el 31/01/2026"
        );
    });

    it("describe la ausencia de rango", () => {
        expect(describirRango({})).toBe("Todas las solicitudes registradas");
    });

    it("indica si hay algún extremo del rango", () => {
        expect(hayRango({})).toBe(false);
        expect(hayRango({ fecha_desde: "", fecha_hasta: null })).toBe(false);
        expect(hayRango({ fecha_desde: "2026-01-01" })).toBe(true);
        expect(hayRango({ fecha_hasta: "2026-01-01" })).toBe(true);
    });
});

describe("armarFilas", () => {
    const metrica = (id_usuario: number, total: number): MetricasUsuario => ({
        status: "success",
        id_usuario,
        fecha_desde: null,
        fecha_hasta: null,
        total,
        solicitudes: [{ id_estado: 1, nombre: "Pendiente", cantidad: total }],
    });

    it("incluye activos, excluye inactivos sin solicitudes y ordena por total y nombre", () => {
        const funcionarios = [
            { id_usuario: 1, nombre: "Zoe", email: "z@x.com", activo: true },
            { id_usuario: 2, nombre: "Ana", email: "a@x.com", activo: true },
            { id_usuario: 3, nombre: "Beto", email: "b@x.com", activo: false },
            { id_usuario: 4, nombre: "Carla", email: "c@x.com", activo: false },
            { id_usuario: 5, nombre: "Dani", email: "d@x.com", activo: true },
        ];
        const metricas = [metrica(1, 2), metrica(2, 2), metrica(3, 5), metrica(4, 0)];

        const filas = armarFilas(funcionarios, metricas);

        expect(filas.map((fila) => fila.nombre)).toEqual(["Beto", "Ana", "Zoe", "Dani"]);
        // Funcionario sin métricas: total 0 y sin estados
        expect(filas[3]).toEqual({ id_usuario: 5, nombre: "Dani", activo: true, total: 0, estados: [] });
        expect(filas[0].estados).toEqual([{ id_estado: 1, nombre: "Pendiente", cantidad: 5 }]);
    });
});
