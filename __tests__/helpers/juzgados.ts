import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { vi } from "vitest";
import type { JuzgadoResumen } from "@/types/juzgado";

export const JUZGADOS: JuzgadoResumen[] = [
    { id_juzgado: 4, numero: "1", nombre: "Juzgado Civil" },
    { id_juzgado: 5, numero: "", nombre: "Juzgado Letrado de Paz" },
    { id_juzgado: 6, numero: "2", nombre: "Trib. Apel. Penal" },
];

// Mock del catálogo de juzgados: se usa con
// vi.mock("@/hooks/useJuzgados", () => import("../helpers/juzgados"));
export const juzgadosState = {
    status: "success" as "loading" | "error" | "success",
    juzgados: JUZGADOS,
    error: "",
    reintentar: vi.fn(),
};

export function resetJuzgados(overrides: Partial<typeof juzgadosState> = {}) {
    Object.assign(juzgadosState, {
        status: "success",
        juzgados: JUZGADOS,
        error: "",
        reintentar: vi.fn(),
        ...overrides,
    });
}

export default function useJuzgados() {
    return juzgadosState;
}

// Busca el juzgado por nombre y elige la primera coincidencia
export async function elegirJuzgado(user: UserEvent, busqueda: string) {
    await user.type(screen.getByRole("combobox", { name: "Buscar juzgado" }), busqueda);
    await user.keyboard("{Enter}");
}

// Los selectores comunes, sin contar los buscadores (que son campos de texto)
export const getSelects = () =>
    screen.getAllByRole("combobox").filter((elemento) => elemento.tagName !== "INPUT");
