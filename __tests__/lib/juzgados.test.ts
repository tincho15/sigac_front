import { describe, expect, it } from "vitest";
import { filtrarPorTexto } from "@/lib/busqueda";
import { buscarJuzgado, describirJuzgado, filtrarJuzgados } from "@/lib/juzgados";
import { JUZGADOS } from "../helpers/juzgados";

describe("filtrarPorTexto", () => {
    const opciones = ["José Pérez", "Ana Gómez", "Ana Pérez"];
    const filtrar = (busqueda: string) => filtrarPorTexto(opciones, busqueda, (opcion) => opcion);

    it("devuelve todas las opciones si no se busca nada", () => {
        expect(filtrar("  ")).toEqual(opciones);
    });

    it("ignora tildes, mayúsculas y el orden de las palabras", () => {
        expect(filtrar("PEREZ jose")).toEqual(["José Pérez"]);
        expect(filtrar("ana")).toEqual(["Ana Gómez", "Ana Pérez"]);
    });

    it("exige que estén todas las palabras", () => {
        expect(filtrar("jose gomez")).toEqual([]);
    });
});

describe("describirJuzgado", () => {
    it("muestra el nombre, con el número si lo tiene", () => {
        expect(describirJuzgado(JUZGADOS[0])).toBe("Juzgado Civil (Nº 1)");
        expect(describirJuzgado(JUZGADOS[1])).toBe("Juzgado Letrado de Paz");
    });

    it("muestra el ID si no se conoce el nombre", () => {
        expect(describirJuzgado({ id_juzgado: 9, numero: "", nombre: "" })).toBe("Juzgado con ID 9");
    });
});

describe("buscarJuzgado", () => {
    it("encuentra el juzgado por ID, o lo devuelve sin nombre", () => {
        expect(buscarJuzgado(JUZGADOS, 5)).toBe(JUZGADOS[1]);
        expect(buscarJuzgado(JUZGADOS, 99)).toEqual({ id_juzgado: 99, numero: "", nombre: "" });
    });
});

describe("filtrarJuzgados", () => {
    it("busca por partes del nombre", () => {
        expect(filtrarJuzgados(JUZGADOS, "apel pen")).toEqual([JUZGADOS[2]]);
    });
});
