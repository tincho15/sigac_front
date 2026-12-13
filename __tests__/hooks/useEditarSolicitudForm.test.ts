import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError, SolicitudServiceError } from "@/services/solicitudes/solicitudService";
import { makeDetalle } from "../helpers/fixtures";

const logout = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const service = vi.hoisted(() => ({
    getSolicitudDetalle: vi.fn(),
    updateSolicitud: vi.fn(),
    updateEstadoSolicitud: vi.fn(),
}));
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...service,
}));

const { default: useEditarSolicitudForm } = await import("@/hooks/useEditarSolicitudForm");

type Hook = { current: ReturnType<typeof useEditarSolicitudForm> };

beforeEach(() => {
    logout.mockReset();
    service.getSolicitudDetalle.mockReset();
    service.updateSolicitud.mockReset();
    service.updateEstadoSolicitud.mockReset();
});

async function renderReady(detalle = makeDetalle()) {
    service.getSolicitudDetalle.mockResolvedValueOnce(detalle);
    const hook = renderHook(() => useEditarSolicitudForm("7"));
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));
    return hook;
}

async function submit(result: Hook) {
    let value: Awaited<ReturnType<Hook["current"]["handleSubmit"]>> = null;
    await act(async () => {
        value = await result.current.handleSubmit();
    });
    return value;
}

describe("useEditarSolicitudForm", () => {
    it("carga la solicitud en el formulario", async () => {
        const { result } = await renderReady();
        expect(result.current.formData).toEqual({ id_tipo: 1, origen: "Juzgado Civil", observaciones: "Urgente" });
        expect(result.current.idEstado).toBe(2);
        expect(result.current.datosEditables).toBe(true);
        expect(result.current.expedientes[0]).toMatchObject({
            id_expediente: 10,
            ubicacion: "SS.7.83, año 2020",
            iue: "2-12345/2024",
            id_juzgado: "5",
            observaciones: "Obs exp",
        });
    });

    it("muestra valores vacíos para datos nulos del expediente", async () => {
        const detalle = makeDetalle({
            observaciones: null,
            expedientes: [
                {
                    ...makeDetalle().expedientes[0],
                    iue: null,
                    ficha: null,
                    nro_archivo: null,
                    observaciones: null,
                    ubicacion: { id_ubicacion: 1, localizacion: null, anio: 2019, materia: null, observaciones: null },
                },
                { ...makeDetalle().expedientes[0], id_expediente: 11, ubicacion: null },
            ],
        });
        const { result } = await renderReady(detalle);
        expect(result.current.formData.observaciones).toBe("");
        expect(result.current.expedientes[0]).toMatchObject({
            iue: "",
            ficha: "",
            nro_archivo: "",
            observaciones: "",
            ubicacion: "sin localización, año 2019",
        });
        expect(result.current.expedientes[1].ubicacion).toBeNull();
    });

    it.each([
        [400, "invalid"],
        [403, "forbidden"],
        [404, "not-found"],
        [500, "error"],
    ])("con HTTP %i al cargar pasa a %s", async (status, expected) => {
        service.getSolicitudDetalle.mockRejectedValueOnce(new SolicitudServiceError("msg", status));
        const { result } = renderHook(() => useEditarSolicitudForm("7"));
        await waitFor(() => expect(result.current.status).toBe(expected));
        expect(result.current.loadError).toBe("msg");
    });

    it("cierra la sesión con 401 al cargar y usa un mensaje por defecto", async () => {
        service.getSolicitudDetalle.mockRejectedValueOnce(new SolicitudServiceError("x", 401));
        renderHook(() => useEditarSolicitudForm("7"));
        await waitFor(() => expect(logout).toHaveBeenCalled());

        service.getSolicitudDetalle.mockRejectedValueOnce("x").mockResolvedValueOnce(makeDetalle());
        const { result } = renderHook(() => useEditarSolicitudForm("7"));
        await waitFor(() => expect(result.current.loadError).toBe("No se pudo obtener la solicitud."));

        await act(() => result.current.reload());
        expect(result.current.status).toBe("ready");
    });

    it("ignora la carga si se desmontó", async () => {
        let resolve!: (v: unknown) => void;
        let reject!: (v: unknown) => void;
        service.getSolicitudDetalle
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        renderHook(() => useEditarSolicitudForm("7")).unmount();
        renderHook(() => useEditarSolicitudForm("7")).unmount();
        await act(async () => {
            resolve(makeDetalle());
            reject(new SolicitudServiceError("x", 401));
        });
        expect(logout).not.toHaveBeenCalled();
    });

    it("no envía nada si no hubo cambios", async () => {
        const { result } = await renderReady();
        expect(await submit(result)).toBe("unchanged");
        expect(service.updateSolicitud).not.toHaveBeenCalled();
    });

    it("no envía si la solicitud no está cargada", async () => {
        service.getSolicitudDetalle.mockRejectedValueOnce(new SolicitudServiceError("x", 404));
        const { result } = renderHook(() => useEditarSolicitudForm("7"));
        await waitFor(() => expect(result.current.status).toBe("not-found"));
        expect(await submit(result)).toBeNull();
    });

    it("valida el formulario y despliega el primer expediente con errores", async () => {
        const { result } = await renderReady();
        act(() => result.current.addExpediente());
        const nuevo = result.current.expedientes[1].key;
        act(() => result.current.toggleExpediente(nuevo, false));

        expect(await submit(result)).toBeNull();
        expect(result.current.expandedKey).toBe(nuevo);
        expect(result.current.errors.expedientes[nuevo]).toBeDefined();

        act(() => result.current.handleExpedienteChange(nuevo, "ficha", "F"));
        expect(result.current.errors.expedientes[nuevo].identificador).toBeUndefined();

        act(() => result.current.removeExpediente(nuevo));
        expect(result.current.errors.expedientes[nuevo]).toBeUndefined();
        expect(result.current.expandedKey).toBeNull();

        // Errores sólo en la solicitud: no se despliega ningún expediente
        act(() => result.current.handleChange("origen", ""));
        expect(await submit(result)).toBeNull();
        expect(result.current.errors.solicitud.origen).toBeDefined();
        act(() => result.current.handleChange("origen", "Otro"));
        expect(result.current.errors.solicitud.origen).toBeUndefined();
    });

    it("arma el PATCH solo con lo que cambió", async () => {
        service.updateSolicitud.mockResolvedValueOnce(makeDetalle());
        const { result } = await renderReady();
        const key = result.current.expedientes[0].key;

        act(() => {
            result.current.handleChange("id_tipo", 2);
            result.current.handleChange("origen", " Nuevo origen ");
            result.current.handleChange("observaciones", "  ");
            result.current.handleExpedienteChange(key, "ficha", "");
            result.current.handleExpedienteChange(key, "id_juzgado", "6");
            result.current.handleExpedienteChange(key, "observaciones", "Nueva obs");
            result.current.addExpediente();
        });
        const nuevo = result.current.expedientes[1].key;
        act(() => {
            result.current.handleExpedienteChange(nuevo, "nro_archivo", "5/2021");
            result.current.handleExpedienteChange(nuevo, "id_juzgado", "1");
        });

        expect(await submit(result)).toBe("saved");
        expect(result.current.isSubmitting).toBe(true);
        expect(service.updateSolicitud).toHaveBeenCalledWith(7, {
            id_tipo: 2,
            origen: "Nuevo origen",
            observaciones: null,
            expedientes: [
                { id_expediente: 10, observaciones: "Nueva obs", ficha: null, id_juzgado: 6 },
                { iue: undefined, ficha: undefined, nro_archivo: "5/2021", id_juzgado: 1, observaciones: undefined },
            ],
        });
        expect(service.updateEstadoSolicitud).not.toHaveBeenCalled();
    });

    it("envía la lista de expedientes si se quitó uno", async () => {
        service.updateSolicitud.mockResolvedValueOnce(makeDetalle());
        const detalle = makeDetalle({
            expedientes: [makeDetalle().expedientes[0], { ...makeDetalle().expedientes[0], id_expediente: 11 }],
        });
        const { result } = await renderReady(detalle);
        act(() => result.current.removeExpediente(result.current.expedientes[1].key));

        expect(await submit(result)).toBe("saved");
        expect(service.updateSolicitud).toHaveBeenCalledWith(7, {
            expedientes: [{ id_expediente: 10, observaciones: "Obs exp" }],
        });
    });

    it("trata como nuevo un expediente con id desconocido", async () => {
        service.updateSolicitud.mockResolvedValueOnce(makeDetalle());
        const { result } = await renderReady();
        // Se reemplaza el expediente por otro con un id que no estaba en la solicitud
        act(() => result.current.removeExpediente(result.current.expedientes[0].key));
        act(() => result.current.addExpediente());
        const key = result.current.expedientes[0].key;
        act(() => {
            result.current.handleExpedienteChange(key, "iue", "2-12345/2024");
            result.current.handleExpedienteChange(key, "id_juzgado", "5");
        });
        expect(await submit(result)).toBe("saved");
        expect(service.updateSolicitud.mock.calls[0][1].expedientes[0]).not.toHaveProperty("id_expediente");
    });

    it("cambia solo el estado", async () => {
        service.updateEstadoSolicitud.mockResolvedValueOnce({
            id_solicitud: 7,
            fecha_fin: "2026-02-01",
            estado: { id_estado: 3, nombre: "Finalizada" },
        });
        const { result } = await renderReady();
        act(() => result.current.handleEstadoChange(3));

        expect(await submit(result)).toBe("saved");
        expect(service.updateEstadoSolicitud).toHaveBeenCalledWith(7, 3);
    });

    it("en una solicitud cerrada solo habilita los datos si se reabre", async () => {
        const { result } = await renderReady(makeDetalle({ estado: { id_estado: 3, nombre: "Finalizada" } }));
        expect(result.current.datosEditables).toBe(false);

        // Sin datos editables no se valida el formulario
        act(() => result.current.handleChange("origen", ""));
        expect(await submit(result)).toBe("unchanged");

        act(() => result.current.handleEstadoChange(2));
        expect(result.current.datosEditables).toBe(true);
    });

    it("tras fallar el estado conserva los datos guardados como punto de partida", async () => {
        const guardada = makeDetalle({ origen: "Guardado" });
        service.updateSolicitud.mockResolvedValueOnce(guardada);
        service.updateEstadoSolicitud.mockRejectedValueOnce(new Error("x"));
        const { result } = await renderReady();

        act(() => {
            result.current.handleChange("origen", "Guardado");
            result.current.handleEstadoChange(3);
        });

        expect(await submit(result)).toBeNull();
        expect(result.current.isSubmitting).toBe(false);
        expect(result.current.solicitud?.origen).toBe("Guardado");
        expect(result.current.submitError).toMatchObject({ detalle: expect.stringMatching(/sí se guardaron/) });

        act(() => result.current.clearSubmitError());
        expect(result.current.submitError).toBeNull();
    });

    it("tras fallar los datos conserva el estado guardado", async () => {
        service.updateEstadoSolicitud.mockResolvedValueOnce({
            id_solicitud: 7,
            fecha_fin: null,
            estado: { id_estado: 2, nombre: "En Proceso" },
        });
        service.updateSolicitud.mockRejectedValueOnce(new SolicitudServiceError("Origen inválido", 400));
        const { result } = await renderReady(makeDetalle({ estado: { id_estado: 4, nombre: "Cancelada" } }));

        act(() => {
            result.current.handleEstadoChange(2);
            result.current.handleChange("origen", "Otro");
        });

        expect(await submit(result)).toBeNull();
        expect(result.current.solicitud?.estado.nombre).toBe("En Proceso");
        expect(result.current.submitError?.detalle).toMatch(/cambio de estado sí se guardó/);
    });

    it("cierra la sesión si venció al guardar", async () => {
        service.updateSolicitud.mockRejectedValueOnce(new SessionExpiredError());
        const { result } = await renderReady();
        act(() => result.current.handleChange("origen", "Otro"));

        expect(await submit(result)).toBeNull();
        expect(logout).toHaveBeenCalled();
        expect(result.current.submitError).toBeNull();
    });

    it("descarta el resultado si se salió de la página mientras se guardaba", async () => {
        let reject!: (e: unknown) => void;
        service.updateSolicitud.mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        const { result, unmount } = await renderReady();
        act(() => result.current.handleChange("origen", "Otro"));

        let promise!: Promise<unknown>;
        act(() => {
            promise = result.current.handleSubmit();
        });
        // Un segundo envío mientras se guarda se ignora
        expect(await result.current.handleSubmit()).toBeNull();
        unmount();
        reject(new Error("x"));
        expect(await promise).toBeNull();
    });

    it("no agrega más expedientes que el máximo", async () => {
        const { result } = await renderReady();
        for (let i = 0; i < 100; i++) {
            act(() => result.current.addExpediente());
        }
        expect(result.current.expedientes).toHaveLength(100);
    });

    it("cambiar un expediente sin errores no toca los errores", async () => {
        const { result } = await renderReady();
        const before = result.current.errors;
        act(() => result.current.handleExpedienteChange(result.current.expedientes[0].key, "ficha", "x"));
        expect(result.current.errors).toBe(before);
        act(() => result.current.toggleExpediente(result.current.expedientes[0].key, true));
        expect(result.current.expandedKey).toBe(result.current.expedientes[0].key);
    });
});
