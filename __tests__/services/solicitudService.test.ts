import { describe, expect, it, vi } from "vitest";
import {
    SessionExpiredError,
    SolicitudServiceError,
    asignarSolicitud,
    createSolicitud,
    extraerSolicitud,
    getMetricasSolicitudes,
    getSolicitudDetalle,
    getSolicitudes,
    getTestigos,
    tieneValor,
    updateEstadoSolicitud,
    updateSolicitud,
} from "@/services/solicitudes/solicitudService";
import { mockFetch, mockResponse } from "../helpers/fetch";
import { makeDetalle, makeSolicitud, makeTestigo } from "../helpers/fixtures";

async function expectServiceError(promise: Promise<unknown>, message: string, status: number) {
    const error = await promise.then(
        () => null,
        (err) => err
    );
    expect(error).toBeInstanceOf(SolicitudServiceError);
    expect(error.message).toBe(message);
    expect(error.status).toBe(status);
}

describe("errores", () => {
    it("SessionExpiredError y SolicitudServiceError tienen nombre y datos", () => {
        expect(new SessionExpiredError().name).toBe("SessionExpiredError");
        const error = new SolicitudServiceError("x", 404);
        expect(error.name).toBe("SolicitudServiceError");
        expect(error.status).toBe(404);
    });
});

describe("tieneValor", () => {
    it("ignora valores vacíos y listas vacías", () => {
        expect(tieneValor(undefined)).toBe(false);
        expect(tieneValor("")).toBe(false);
        expect(tieneValor([])).toBe(false);
        expect(tieneValor([1])).toBe(true);
        expect(tieneValor(0)).toBe(true);
        expect(tieneValor("a")).toBe(true);
    });
});

describe("getSolicitudes", () => {
    const data = { status: "success", total: 1, page: 1, limit: 10, totalPages: 1, solicitudes: [makeSolicitud()] };

    it("arma la query solo con los filtros con valor", async () => {
        const fetchMock = mockFetch(mockResponse(data), mockResponse(data));

        expect(await getSolicitudes()).toEqual(data);
        expect(fetchMock.mock.calls[0][0]).toBe("/api/solicitudes?page=1&limit=10");

        await getSolicitudes(2, 5, { id_estado: [1, 2], iue: "", nro_archivo: "10", id_juzgado: undefined });
        expect(fetchMock.mock.calls[1][0]).toBe("/api/solicitudes?page=2&limit=5&id_estado=1%2C2&nro_archivo=10");
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(getSolicitudes()).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza un error si la respuesta no es válida", async () => {
        mockFetch(mockResponse({ status: "success", solicitudes: null }));
        await expect(getSolicitudes()).rejects.toThrow("No se pudieron cargar las solicitudes.");

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expect(getSolicitudes()).rejects.toThrow("No se pudieron cargar las solicitudes.");
    });
});

describe("updateEstadoSolicitud", () => {
    const solicitud = { id_solicitud: 1, fecha_fin: null, estado: { id_estado: 2, nombre: "En Proceso" } };

    it("envía el nuevo estado y devuelve la solicitud actualizada", async () => {
        const fetchMock = mockFetch(mockResponse({ status: "success", solicitud }));
        expect(await updateEstadoSolicitud(1, 2)).toEqual(solicitud);
        expect(fetchMock).toHaveBeenCalledWith("/api/solicitudes/1/estado", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id_estado: 2 }),
        });
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(updateEstadoSolicitud(1, 2)).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza SolicitudServiceError con el código y mensaje", async () => {
        mockFetch(mockResponse({ status: "error", message: "Cerrada" }, { status: 409 }));
        await expectServiceError(updateEstadoSolicitud(1, 2), "Cerrada", 409);

        mockFetch(mockResponse({ status: "success" }));
        await expectServiceError(updateEstadoSolicitud(1, 2), "No se pudo actualizar el estado de la solicitud.", 502);

        mockFetch(mockResponse({ status: "error", solicitud }));
        await expectServiceError(updateEstadoSolicitud(1, 2), "No se pudo actualizar el estado de la solicitud.", 502);
    });
});

describe("getSolicitudDetalle", () => {
    it("devuelve el detalle codificando el id", async () => {
        const detalle = makeDetalle();
        const fetchMock = mockFetch(mockResponse(detalle));
        expect(await getSolicitudDetalle("7 /")).toEqual(detalle);
        expect(fetchMock.mock.calls[0][0]).toBe("/api/solicitudes/7%20%2F");
    });

    it("lanza SolicitudServiceError con el mensaje que corresponda", async () => {
        mockFetch(mockResponse({ errors: ["Id inválido", "Otro"] }, { status: 400 }));
        await expectServiceError(getSolicitudDetalle("x"), "Id inválido. Otro", 400);

        mockFetch(mockResponse({ message: "No existe" }, { status: 404 }));
        await expectServiceError(getSolicitudDetalle("1"), "No existe", 404);

        mockFetch(mockResponse({ algo: 1 }));
        await expectServiceError(getSolicitudDetalle("1"), "No se pudo obtener la solicitud.", 502);

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expectServiceError(getSolicitudDetalle("1"), "No se pudo obtener la solicitud.", 500);
    });
});

describe("getTestigos", () => {
    it("devuelve los testigos", async () => {
        const testigos = [makeTestigo()];
        mockFetch(mockResponse({ status: "success", testigos }));
        expect(await getTestigos("7")).toEqual(testigos);
    });

    it("lanza SolicitudServiceError con el mensaje que corresponda", async () => {
        mockFetch(mockResponse({ errors: ["a"] }, { status: 400 }));
        await expectServiceError(getTestigos("7"), "a", 400);

        mockFetch(mockResponse({ message: "No está en proceso" }, { status: 409 }));
        await expectServiceError(getTestigos("7"), "No está en proceso", 409);

        mockFetch(mockResponse({ error: "Prohibido" }, { status: 403 }));
        await expectServiceError(getTestigos("7"), "Prohibido", 403);

        mockFetch(mockResponse({}));
        await expectServiceError(getTestigos("7"), "No se pudieron generar los testigos.", 502);

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expectServiceError(getTestigos("7"), "No se pudieron generar los testigos.", 500);
    });
});

describe("updateSolicitud", () => {
    it("envía los cambios y devuelve el detalle", async () => {
        const detalle = makeDetalle();
        const fetchMock = mockFetch(mockResponse(detalle));
        expect(await updateSolicitud(7, { origen: "x" })).toEqual(detalle);
        expect(fetchMock.mock.calls[0]).toEqual([
            "/api/solicitudes/7",
            { method: "PATCH", headers: { "Content-Type": "application/json" }, body: '{"origen":"x"}' },
        ]);
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(updateSolicitud(7, {})).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza SolicitudServiceError con el mensaje que corresponda", async () => {
        mockFetch(mockResponse({ errors: ["a", "b"] }, { status: 400 }));
        await expectServiceError(updateSolicitud(7, {}), "a. b", 400);

        mockFetch(mockResponse({ message: "Cerrada" }, { status: 409 }));
        await expectServiceError(updateSolicitud(7, {}), "Cerrada", 409);

        mockFetch(mockResponse({ error: "Prohibido" }, { status: 403 }));
        await expectServiceError(updateSolicitud(7, {}), "Prohibido", 403);

        mockFetch(mockResponse({}));
        await expectServiceError(updateSolicitud(7, {}), "No se pudieron guardar los cambios.", 502);

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expectServiceError(updateSolicitud(7, {}), "No se pudieron guardar los cambios.", 500);
    });
});

describe("asignarSolicitud", () => {
    const asignacion = {
        id_asignacion: 1,
        id_solicitud: 7,
        fecha_asignacion: "2026-01-01",
        asignado: { id_usuario: 2, nombre: "Bruno" },
    };

    it("envía el funcionario y devuelve la asignación", async () => {
        const fetchMock = mockFetch(mockResponse({ asignacion }, { status: 201 }));
        expect(await asignarSolicitud(7, 2)).toEqual(asignacion);
        expect(fetchMock.mock.calls[0][0]).toBe("/api/solicitudes/7/asignaciones");
        expect(fetchMock.mock.calls[0][1].body).toBe(JSON.stringify({ id_asignado: 2 }));
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(asignarSolicitud(7, 2)).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza SolicitudServiceError con el mensaje que corresponda", async () => {
        mockFetch(mockResponse({ errors: ["a"] }, { status: 400 }));
        await expectServiceError(asignarSolicitud(7, 2), "a", 400);

        mockFetch(mockResponse({ message: "Inactivo" }, { status: 409 }));
        await expectServiceError(asignarSolicitud(7, 2), "Inactivo", 409);

        mockFetch(mockResponse({ error: "Prohibido" }, { status: 403 }));
        await expectServiceError(asignarSolicitud(7, 2), "Prohibido", 403);

        mockFetch(mockResponse({}));
        await expectServiceError(asignarSolicitud(7, 2), "No se pudo asignar la solicitud.", 502);

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expectServiceError(asignarSolicitud(7, 2), "No se pudo asignar la solicitud.", 500);
    });
});

describe("createSolicitud", () => {
    const nueva = { id_tipo: 1, origen: "x", expedientes: [{ id_juzgado: 1, iue: "1-1/2024" }] };

    it("envía la solicitud y devuelve la creada", async () => {
        const creada = { id_solicitud: 9 };
        const fetchMock = mockFetch(mockResponse(creada, { status: 201 }));
        expect(await createSolicitud(nueva)).toEqual(creada);
        expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST", body: JSON.stringify(nueva) });
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(createSolicitud(nueva)).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza el mensaje que corresponda", async () => {
        mockFetch(mockResponse({ errors: ["a", "b"] }, { status: 400 }));
        await expect(createSolicitud(nueva)).rejects.toThrow("a. b");

        mockFetch(mockResponse({ message: "m" }, { status: 400 }));
        await expect(createSolicitud(nueva)).rejects.toThrow("m");

        mockFetch(mockResponse({ error: "e" }, { status: 403 }));
        await expect(createSolicitud(nueva)).rejects.toThrow("e");

        mockFetch(mockResponse(null, { json: false }));
        await expect(createSolicitud(nueva)).rejects.toThrow("No se pudo registrar la solicitud.");
    });
});

describe("getMetricasSolicitudes", () => {
    const metricas = { status: "success", fecha_desde: null, fecha_hasta: null, total: 0, estados: [] };

    it("consulta con y sin rango", async () => {
        const fetchMock = mockFetch(mockResponse(metricas), mockResponse(metricas));
        expect(await getMetricasSolicitudes()).toEqual(metricas);
        expect(fetchMock.mock.calls[0][0]).toBe("/api/solicitudes/metricas");

        await getMetricasSolicitudes({ fecha_desde: "2026-01-01", fecha_hasta: "2026-02-01" });
        expect(fetchMock.mock.calls[1][0]).toBe(
            "/api/solicitudes/metricas?fecha_desde=2026-01-01&fecha_hasta=2026-02-01"
        );
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(getMetricasSolicitudes()).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza SolicitudServiceError con el mensaje que corresponda", async () => {
        mockFetch(mockResponse({ status: "error", errors: ["Rango inválido"] }, { status: 400 }));
        await expectServiceError(getMetricasSolicitudes(), "Rango inválido", 400);

        mockFetch(mockResponse({ status: "error", message: "m" }, { status: 400 }));
        await expectServiceError(getMetricasSolicitudes(), "m", 400);

        mockFetch(mockResponse({ error: "Prohibido" }, { status: 403 }));
        await expectServiceError(getMetricasSolicitudes(), "Prohibido", 403);

        // 2xx con forma inesperada: no se usa el mensaje de la respuesta
        mockFetch(mockResponse({ status: "success", estados: null, message: "x" }));
        await expectServiceError(getMetricasSolicitudes(), "No se pudieron obtener las métricas.", 502);

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expectServiceError(getMetricasSolicitudes(), "No se pudieron obtener las métricas.", 500);
    });
});

describe("extraerSolicitud", () => {
    const fotos = [new File(["x"], "a.jpg"), new File(["y"], "b.jpg")];

    it("envía los archivos y devuelve el borrador", async () => {
        const extraccion = { borrador: { expedientes: [] }, errores: [], advertencias: [] };
        const fetchMock = mockFetch(mockResponse(extraccion));
        const controller = new AbortController();

        expect(await extraerSolicitud(fotos, controller.signal)).toEqual(extraccion);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("/api/solicitudes/extraccion");
        expect(init.method).toBe("POST");
        expect(init.signal).toBe(controller.signal);
        expect((init.body as FormData).getAll("archivos")).toHaveLength(2);
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(extraerSolicitud(fotos)).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza el mensaje que corresponda", async () => {
        mockFetch(mockResponse({ errors: ["a", "b"] }, { status: 400 }));
        await expect(extraerSolicitud(fotos)).rejects.toThrow("a. b");

        mockFetch(mockResponse({ message: "No se pudo leer" }, { status: 422 }));
        await expect(extraerSolicitud(fotos)).rejects.toThrow("No se pudo leer");

        mockFetch(mockResponse({ error: "Prohibido" }, { status: 403 }));
        await expect(extraerSolicitud(fotos)).rejects.toThrow("Prohibido");

        mockFetch(mockResponse(null, { status: 502, json: false }));
        await expect(extraerSolicitud(fotos)).rejects.toThrow(
            "No se pudo leer el documento. Por favor, intente nuevamente."
        );
    });

    it("informa si no hay conexión y deja pasar la cancelación", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
        await expect(extraerSolicitud(fotos)).rejects.toThrow("No se pudo conectar con el servidor.");

        const controller = new AbortController();
        controller.abort();
        const cancelada = new DOMException("Cancelada", "AbortError");
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cancelada));
        await expect(extraerSolicitud(fotos, controller.signal)).rejects.toBe(cancelada);
    });
});
