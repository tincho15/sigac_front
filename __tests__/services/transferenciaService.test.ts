import { describe, expect, it, vi } from "vitest";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import {
    createTransferencia,
    extraerTransferencia,
    TransferenciaServiceError,
} from "@/services/transferencias/transferenciaService";
import { mockFetch, mockResponse } from "../helpers/fetch";
import { makeExtraccion } from "../helpers/fixtures";

const archivo = new File(["x"], "relacionado.ods");
const nueva = { id_juzgado: 4, usuario_receptor: "Ana", expedientes: [{ iue: "2-1/2020" }] };

describe("extraerTransferencia", () => {
    it("envía el archivo, con el juzgado solo si se eligió", async () => {
        const extraccion = makeExtraccion();
        const fetchMock = mockFetch(mockResponse(extraccion), mockResponse(extraccion));

        expect(await extraerTransferencia(archivo)).toEqual(extraccion);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("/api/transferencias/extraccion");
        expect(init.method).toBe("POST");
        expect((init.body.get("archivo") as File).name).toBe("relacionado.ods");
        expect(init.body.has("id_juzgado")).toBe(false);

        await extraerTransferencia(archivo, 4);
        expect(fetchMock.mock.calls[1][1].body.get("id_juzgado")).toBe("4");
    });

    it("usa un mensaje genérico si la respuesta no es JSON", async () => {
        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expect(extraerTransferencia(archivo)).rejects.toThrow(
            "Error al cargar el archivo, vuelva a intentarlo."
        );
    });
});

describe("createTransferencia", () => {
    it("envía la transferencia como JSON", async () => {
        const creada = { id_transferencia: 3 };
        const fetchMock = mockFetch(mockResponse(creada, { status: 201 }));
        expect(await createTransferencia(nueva)).toEqual(creada);
        expect(fetchMock).toHaveBeenCalledWith("/api/transferencias", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(nueva),
        });
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(createTransferencia(nueva)).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("informa si no hay conexión", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
        await expect(createTransferencia(nueva)).rejects.toThrow("No se pudo conectar con el servidor.");
    });

    it.each([
        [{ errors: ["a", "b"], message: "m" }, ["a", "b"]],
        [{ errors: [], message: "m" }, ["m"]],
        [{ error: "Prohibido" }, ["Prohibido"]],
        [{}, ["No se pudo registrar la transferencia."]],
    ])("conserva los errores del backend (%#)", async (body, errores) => {
        mockFetch(mockResponse(body, { status: 400 }));
        const error = await createTransferencia(nueva).catch((e) => e);
        expect(error).toBeInstanceOf(TransferenciaServiceError);
        expect(error.errores).toEqual(errores);
    });
});
