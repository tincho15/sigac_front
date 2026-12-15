import { describe, expect, it, vi } from "vitest";
import { getJuzgados } from "@/services/juzgados/juzgadoService";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { mockFetch, mockResponse } from "../helpers/fetch";
import { JUZGADOS } from "../helpers/juzgados";

describe("getJuzgados", () => {
    it("devuelve el catálogo", async () => {
        const fetchMock = mockFetch(mockResponse(JUZGADOS));
        expect(await getJuzgados()).toEqual(JUZGADOS);
        expect(fetchMock).toHaveBeenCalledWith("/api/juzgados", { cache: "no-store" });
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(getJuzgados()).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("informa si no hay conexión", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
        await expect(getJuzgados()).rejects.toThrow("No se pudo conectar con el servidor.");
    });

    it.each([
        [mockResponse({ message: "Falló" }, { status: 500 }), "Falló"],
        [mockResponse({ error: "Prohibido" }, { status: 403 }), "Prohibido"],
        [mockResponse([], { status: 500 }), "No se pudo obtener el listado de juzgados."],
        [mockResponse(null, { json: false }), "No se pudo obtener el listado de juzgados."],
    ])("lanza el mensaje del backend o uno genérico (%#)", async (response, mensaje) => {
        mockFetch(response);
        await expect(getJuzgados()).rejects.toThrow(mensaje);
    });
});
