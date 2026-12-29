import { describe, expect, it } from "vitest";
import { getExpedientes } from "@/services/expedientes/expedienteService";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { mockFetch, mockResponse } from "../helpers/fetch";

describe("getExpedientes", () => {
    it("pide la página con los filtros que tienen valor", async () => {
        const body = { status: "success", total: 0, page: 2, limit: 10, totalPages: 0, expedientes: [] };
        const fetchMock = mockFetch(mockResponse(body));

        expect(
            await getExpedientes(2, 10, { iue: "2-1/2020", nro_archivo: "", ficha: "F 1", id_juzgado: 4 })
        ).toEqual(body);
        expect(fetchMock).toHaveBeenCalledWith(
            "/api/expedientes?page=2&limit=10&iue=2-1%2F2020&ficha=F+1&id_juzgado=4",
            { method: "GET", cache: "no-store" }
        );
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(getExpedientes()).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it.each([
        ["un error del backend", mockResponse({ status: "error" }, { status: 500 })],
        ["una respuesta que no es JSON", mockResponse(null, { json: false })],
        ["una respuesta sin listado", mockResponse({ status: "success" })],
    ])("informa el error ante %s", async (_, response) => {
        mockFetch(response);
        await expect(getExpedientes()).rejects.toThrow("No se pudieron cargar los expedientes.");
    });
});
