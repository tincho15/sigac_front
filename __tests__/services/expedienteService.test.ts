import { describe, expect, it } from "vitest";
import { getExpedientes, UPDATE_ERROR, updateExpediente } from "@/services/expedientes/expedienteService";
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

describe("updateExpediente", () => {
    it("envía solo los cambios", async () => {
        const fetchMock = mockFetch(mockResponse({ id_expediente: 7 }));
        await updateExpediente(7, { iue: null, id_juzgado: 5 });
        expect(fetchMock).toHaveBeenCalledWith("/api/expedientes/7", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ iue: null, id_juzgado: 5 }),
        });
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(updateExpediente(7, { ficha: "F" })).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it.each([
        ["los errores de validación", { errors: ["a", "b"] }, "a. b"],
        ["el mensaje del backend", { message: "El IUE ya pertenece a otro expediente" }, "El IUE ya pertenece a otro expediente"],
        ["el error del middleware de roles", { error: "Sin permisos" }, "Sin permisos"],
        ["un mensaje genérico si no hay detalle", null, UPDATE_ERROR],
    ])("informa %s", async (_, body, mensaje) => {
        mockFetch(mockResponse(body, { status: 409 }));
        await expect(updateExpediente(7, { ficha: "F" })).rejects.toMatchObject({
            message: mensaje,
            status: 409,
        });
    });
});
