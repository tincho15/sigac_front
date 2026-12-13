import { describe, expect, it, vi } from "vitest";
import {
    ESTADO_ERROR,
    SAVE_ERROR,
    datosEditables,
    estaCerrada,
    guardarEdicion,
} from "@/lib/solicitudes/editarSolicitud";
import {
    SessionExpiredError,
    SolicitudServiceError,
    type EstadoActualizado,
} from "@/services/solicitudes/solicitudService";
import { makeDetalle } from "../../helpers/fixtures";

const estado: EstadoActualizado = {
    id_solicitud: 7,
    fecha_fin: "2026-02-01T00:00:00.000Z",
    estado: { id_estado: 3, nombre: "Finalizada" },
};

function setup() {
    const order: string[] = [];
    const updateSolicitud = vi.fn(async () => {
        order.push("datos");
        return makeDetalle();
    });
    const updateEstado = vi.fn(async () => {
        order.push("estado");
        return estado;
    });
    return { order, acciones: { updateSolicitud, updateEstado } };
}

describe("estaCerrada / datosEditables", () => {
    it("considera cerradas las solicitudes finalizadas o canceladas", () => {
        expect(estaCerrada("Finalizada")).toBe(true);
        expect(estaCerrada("Cancelada")).toBe(true);
        expect(estaCerrada("Pendiente")).toBe(false);
    });

    it("habilita los datos si la solicitud está abierta o se reabre", () => {
        expect(datosEditables("Pendiente", "Finalizada")).toBe(true);
        expect(datosEditables("Finalizada", "En Proceso")).toBe(true);
        expect(datosEditables("Finalizada", "Cancelada")).toBe(false);
    });
});

describe("guardarEdicion", () => {
    it("en una solicitud abierta guarda primero los datos y después el estado", async () => {
        const { order, acciones } = setup();
        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Pendiente",
            cambios: { origen: "Nuevo" },
            idEstado: 3,
            acciones,
        });

        expect(result).toEqual({ ok: true });
        expect(order).toEqual(["datos", "estado"]);
        expect(acciones.updateSolicitud).toHaveBeenCalledWith(7, { origen: "Nuevo" });
        expect(acciones.updateEstado).toHaveBeenCalledWith(7, 3);
    });

    it("en una solicitud cerrada que se reabre guarda primero el estado", async () => {
        const { order, acciones } = setup();
        await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Finalizada",
            cambios: { origen: "Nuevo" },
            idEstado: 2,
            acciones,
        });
        expect(order).toEqual(["estado", "datos"]);
    });

    it("no llama al backend si no hay cambios", async () => {
        const { order, acciones } = setup();
        expect(
            await guardarEdicion({ idSolicitud: 7, estadoOriginal: "Cancelada", cambios: {}, acciones })
        ).toEqual({ ok: true });
        expect(order).toEqual([]);
    });

    it("informa la sesión vencida sin mensaje de error", async () => {
        const { acciones } = setup();
        acciones.updateSolicitud.mockRejectedValueOnce(new SessionExpiredError());

        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Pendiente",
            cambios: { origen: "x" },
            idEstado: 3,
            acciones,
        });

        expect(result).toMatchObject({ ok: false, error: null, sessionExpired: true });
        expect(acciones.updateEstado).not.toHaveBeenCalled();
    });

    it("muestra el mensaje del backend para errores 4xx al guardar los datos", async () => {
        const { acciones } = setup();
        acciones.updateSolicitud.mockRejectedValueOnce(new SolicitudServiceError("Origen inválido", 400));

        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Pendiente",
            cambios: { origen: "x" },
            acciones,
        });

        expect(result).toMatchObject({
            ok: false,
            sessionExpired: false,
            error: { titulo: "No se pudieron guardar los cambios", detalle: "Origen inválido" },
        });
    });

    it("usa el mensaje genérico para errores del servidor o de conexión", async () => {
        const { acciones } = setup();
        acciones.updateSolicitud.mockRejectedValueOnce(new SolicitudServiceError("boom", 500));
        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Pendiente",
            cambios: { origen: "x" },
            acciones,
        });
        expect(result).toMatchObject({ ok: false, error: { titulo: SAVE_ERROR } });

        acciones.updateSolicitud.mockRejectedValueOnce("network");
        const result2 = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Pendiente",
            cambios: { origen: "x" },
            acciones,
        });
        expect(result2).toMatchObject({ ok: false, error: { titulo: SAVE_ERROR } });
    });

    it("avisa que los datos se guardaron cuando falla el estado", async () => {
        const { acciones } = setup();
        acciones.updateEstado.mockRejectedValueOnce(new Error("fallo"));

        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Pendiente",
            cambios: { origen: "x" },
            idEstado: 3,
            acciones,
        });

        expect(result).toMatchObject({
            ok: false,
            error: { titulo: ESTADO_ERROR, detalle: "Los demás cambios de la solicitud sí se guardaron." },
        });
        expect(result.ok === false && result.datosGuardados).toBeTruthy();
    });

    it("falla el estado sin datos previos guardados", async () => {
        const { acciones } = setup();
        acciones.updateEstado.mockRejectedValueOnce(new Error("fallo"));
        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Pendiente",
            cambios: {},
            idEstado: 3,
            acciones,
        });
        expect(result).toMatchObject({ ok: false, error: { titulo: ESTADO_ERROR } });
        expect(result.ok === false && result.error?.detalle).toBeUndefined();
    });

    it("avisa que el estado se guardó cuando fallan los datos de una solicitud reabierta", async () => {
        const { acciones } = setup();
        acciones.updateSolicitud.mockRejectedValueOnce(new SolicitudServiceError("Origen inválido", 400));

        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Finalizada",
            cambios: { origen: "x" },
            idEstado: 2,
            acciones,
        });

        expect(result).toMatchObject({
            ok: false,
            estadoGuardado: estado,
            error: { detalle: "Origen inválido. El cambio de estado sí se guardó." },
        });
    });

    it("agrega el aviso del estado aunque el error de datos no tenga detalle", async () => {
        const { acciones } = setup();
        acciones.updateSolicitud.mockRejectedValueOnce(new Error("conexión"));

        const result = await guardarEdicion({
            idSolicitud: 7,
            estadoOriginal: "Cancelada",
            cambios: { origen: "x" },
            idEstado: 1,
            acciones,
        });

        expect(result).toMatchObject({
            ok: false,
            error: { titulo: SAVE_ERROR, detalle: "El cambio de estado sí se guardó." },
        });
    });
});
