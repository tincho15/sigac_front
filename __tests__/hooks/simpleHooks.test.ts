import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError, SolicitudServiceError } from "@/services/solicitudes/solicitudService";
import { makeDetalle, makeTestigo } from "../helpers/fixtures";

const logout = vi.fn();
const refreshUser = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({
    useAuth: () => ({ logout, refreshUser }),
}));

const service = vi.hoisted(() => ({
    getMetricasSolicitudes: vi.fn(),
    getSolicitudDetalle: vi.fn(),
    getTestigos: vi.fn(),
}));
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...service,
}));

const users = vi.hoisted(() => ({ getFuncionarios: vi.fn(), getMetricasUsuario: vi.fn() }));
vi.mock("@/services/users/userService", () => users);

const { default: useMetricasSolicitudes } = await import("@/hooks/useMetricasSolicitudes");
const { default: useMetricasPorFuncionario } = await import("@/hooks/useMetricasPorFuncionario");
const { default: useSolicitudDetalle } = await import("@/hooks/useSolicitudDetalle");
const { default: useTestigos } = await import("@/hooks/useTestigos");

beforeEach(() => {
    logout.mockReset();
    refreshUser.mockReset();
});

describe("useMetricasSolicitudes", () => {
    const metricas = { status: "success" as const, fecha_desde: null, fecha_hasta: null, total: 3, estados: [] };

    it("carga las métricas y permite reintentar tras un error", async () => {
        service.getMetricasSolicitudes.mockRejectedValueOnce(new Error("falló")).mockResolvedValueOnce(metricas);
        const filtro = {};
        const { result } = renderHook(() => useMetricasSolicitudes(filtro));

        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(result.current.error).toBe("falló");

        act(() => result.current.retry());
        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.metricas).toEqual(metricas);
    });

    it("usa un mensaje por defecto para errores desconocidos", async () => {
        service.getMetricasSolicitudes.mockRejectedValueOnce("x");
        const filtro = {};
        const { result } = renderHook(() => useMetricasSolicitudes(filtro));
        await waitFor(() => expect(result.current.error).toBe("No se pudieron obtener las métricas."));
    });

    it("cierra la sesión si venció", async () => {
        service.getMetricasSolicitudes.mockRejectedValueOnce(new SessionExpiredError());
        const filtro = {};
        renderHook(() => useMetricasSolicitudes(filtro));
        await waitFor(() => expect(logout).toHaveBeenCalled());
    });

    it("ignora respuestas que llegan después de desmontar", async () => {
        let resolve!: (value: unknown) => void;
        let reject!: (value: unknown) => void;
        service.getMetricasSolicitudes
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        const filtro = {};
        const first = renderHook(() => useMetricasSolicitudes(filtro));
        first.unmount();
        const second = renderHook(() => useMetricasSolicitudes(filtro));
        second.unmount();
        await act(async () => {
            resolve(metricas);
            reject(new Error("x"));
        });
        expect(logout).not.toHaveBeenCalled();
    });
});

describe("useMetricasPorFuncionario", () => {
    it("arma las filas de todos los funcionarios", async () => {
        users.getFuncionarios.mockResolvedValueOnce([
            { id_usuario: 1, nombre: "Ana", email: "a", activo: true },
        ]);
        users.getMetricasUsuario.mockResolvedValueOnce({ id_usuario: 1, total: 2, solicitudes: [] });
        const filtro = { fecha_desde: "2026-01-01" };
        const { result } = renderHook(() => useMetricasPorFuncionario(filtro));

        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.filas).toEqual([
            { id_usuario: 1, nombre: "Ana", activo: true, total: 2, estados: [] },
        ]);
        expect(users.getMetricasUsuario).toHaveBeenCalledWith(1, filtro);
    });

    it("informa error si falla alguna consulta y permite reintentar", async () => {
        users.getFuncionarios.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce([]);
        const filtro = {};
        const { result } = renderHook(() => useMetricasPorFuncionario(filtro));
        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(result.current.filas).toEqual([]);

        act(() => result.current.retry());
        await waitFor(() => expect(result.current.status).toBe("success"));
    });

    it("cierra la sesión si venció", async () => {
        users.getFuncionarios.mockRejectedValueOnce(new SessionExpiredError());
        const filtro = {};
        renderHook(() => useMetricasPorFuncionario(filtro));
        await waitFor(() => expect(logout).toHaveBeenCalled());
    });

    it("ignora respuestas que llegan después de desmontar", async () => {
        let resolve!: (value: unknown) => void;
        let reject!: (value: unknown) => void;
        users.getFuncionarios
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        const filtro = {};
        renderHook(() => useMetricasPorFuncionario(filtro)).unmount();
        renderHook(() => useMetricasPorFuncionario(filtro)).unmount();
        await act(async () => {
            resolve([]);
            reject(new SessionExpiredError());
        });
        expect(logout).not.toHaveBeenCalled();
    });
});

describe("useSolicitudDetalle", () => {
    it("carga el detalle y lo refresca", async () => {
        const detalle = makeDetalle();
        const actualizado = makeDetalle({ origen: "Otro" });
        service.getSolicitudDetalle.mockResolvedValueOnce(detalle).mockResolvedValueOnce(actualizado);
        const { result } = renderHook(() => useSolicitudDetalle("7"));

        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.solicitud).toEqual(detalle);

        await act(() => result.current.refresh());
        expect(result.current.solicitud).toEqual(actualizado);
    });

    it.each([
        [400, "invalid"],
        [403, "forbidden"],
        [404, "not-found"],
        [500, "error"],
    ])("con HTTP %i pasa a %s", async (status, expected) => {
        service.getSolicitudDetalle.mockRejectedValueOnce(new SolicitudServiceError("msg", status));
        const { result } = renderHook(() => useSolicitudDetalle("7"));
        await waitFor(() => expect(result.current.status).toBe(expected));
        expect(result.current.error).toBe("msg");
    });

    it("usa un mensaje por defecto y permite recargar", async () => {
        service.getSolicitudDetalle.mockRejectedValueOnce("x").mockResolvedValueOnce(makeDetalle());
        const { result } = renderHook(() => useSolicitudDetalle("7"));
        await waitFor(() => expect(result.current.error).toBe("No se pudo obtener la solicitud."));
        await act(() => result.current.reload());
        expect(result.current.status).toBe("success");
    });

    it("cierra la sesión con 401, al cargar y al refrescar", async () => {
        service.getSolicitudDetalle.mockRejectedValueOnce(new SolicitudServiceError("x", 401));
        const { result } = renderHook(() => useSolicitudDetalle("7"));
        await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
        expect(result.current.status).toBe("loading");

        service.getSolicitudDetalle.mockRejectedValueOnce(new SolicitudServiceError("x", 401));
        await act(() => result.current.refresh());
        expect(logout).toHaveBeenCalledTimes(2);

        // Otros errores al refrescar conservan los datos sin cerrar la sesión
        service.getSolicitudDetalle.mockRejectedValueOnce(new Error("x"));
        await act(() => result.current.refresh());
        expect(logout).toHaveBeenCalledTimes(2);
    });

    it("ignora la respuesta si se desmontó", async () => {
        let resolve!: (value: unknown) => void;
        let reject!: (value: unknown) => void;
        service.getSolicitudDetalle
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        renderHook(() => useSolicitudDetalle("7")).unmount();
        renderHook(() => useSolicitudDetalle("8")).unmount();
        await act(async () => {
            resolve(makeDetalle());
            reject(new SolicitudServiceError("x", 401));
        });
        expect(logout).not.toHaveBeenCalled();
    });
});

describe("useTestigos", () => {
    it("convierte los testigos a texto editable", async () => {
        service.getTestigos.mockResolvedValueOnce([
            makeTestigo(),
            makeTestigo({
                expediente: { id_expediente: 11, iue: null, ficha: null, nro_archivo: null },
                ubicaciones: [
                    { id_ubicacion: 2, localizacion: null, sector: null, anio: 2020, materia: null, observaciones: "o" },
                ],
                fecha_generacion: "no-es-fecha",
            }),
        ]);
        const { result } = renderHook(() => useTestigos("7"));

        await waitFor(() => expect(result.current.status).toBe("ready"));
        const [primero, segundo] = result.current.testigos;
        expect(primero).toMatchObject({
            key: 10,
            iue: "2-12345/2024",
            juzgado: "5 - Juzgado Letrado",
            nro_solicitud: "7",
            tipo: "Desarchivo",
            generado_por: "Ana Pérez",
            observaciones: "",
        });
        expect(primero.fecha_solicitud).not.toBe("");
        expect(primero.ubicaciones[0]).toEqual({
            key: "u-1",
            localizacion: "SS.7.83",
            sector: "SubSuelo",
            materia: "Civil",
            observaciones: "",
        });
        expect(segundo).toMatchObject({ iue: "", ficha: "", nro_archivo: "", fecha_generacion: "" });
        expect(segundo.ubicaciones[0]).toMatchObject({ localizacion: "", sector: "", materia: "", observaciones: "o" });
    });

    it("permite corregir, agregar, quitar y restablecer", async () => {
        service.getTestigos.mockResolvedValueOnce([makeTestigo(), makeTestigo({ expediente: { id_expediente: 11, iue: null, ficha: null, nro_archivo: null } })]);
        const { result } = renderHook(() => useTestigos("7"));
        await waitFor(() => expect(result.current.status).toBe("ready"));

        expect(result.current.isModified(result.current.testigos[0])).toBe(false);

        act(() => result.current.changeCampo(10, "observaciones", "Nota"));
        expect(result.current.testigos[0].observaciones).toBe("Nota");
        expect(result.current.isModified(result.current.testigos[0])).toBe(true);
        expect(result.current.isModified(result.current.testigos[1])).toBe(false);

        act(() => result.current.changeUbicacion(10, "u-1", "sector", "Piso 1"));
        expect(result.current.testigos[0].ubicaciones[0].sector).toBe("Piso 1");

        act(() => result.current.addUbicacion(10));
        expect(result.current.testigos[0].ubicaciones).toHaveLength(2);
        const nueva = result.current.testigos[0].ubicaciones[1];
        expect(nueva.key).toBe("n-0");

        act(() => result.current.changeUbicacion(10, nueva.key, "materia", "Penal"));
        expect(result.current.testigos[0].ubicaciones[0].sector).toBe("Piso 1");

        act(() => result.current.removeUbicacion(10, "u-1"));
        expect(result.current.testigos[0].ubicaciones.map((u) => u.key)).toEqual(["n-0"]);

        act(() => result.current.resetTestigo(10));
        expect(result.current.isModified(result.current.testigos[0])).toBe(false);
        expect(result.current.testigos[0].ubicaciones[0].key).toBe("u-1");

        // Restablecer un testigo inexistente no cambia nada
        act(() => result.current.resetTestigo(999));
        expect(result.current.testigos).toHaveLength(2);
    });

    it.each([
        [400, "invalid"],
        [403, "forbidden"],
        [404, "not-found"],
        [409, "not-in-process"],
        [500, "error"],
    ])("con HTTP %i pasa a %s", async (status, expected) => {
        service.getTestigos.mockRejectedValueOnce(new SolicitudServiceError("msg", status));
        const { result } = renderHook(() => useTestigos("7"));
        await waitFor(() => expect(result.current.status).toBe(expected));
        expect(result.current.error).toBe("msg");
    });

    it("usa un mensaje por defecto, cierra la sesión con 401 y recarga", async () => {
        service.getTestigos.mockRejectedValueOnce("x");
        const { result } = renderHook(() => useTestigos("7"));
        await waitFor(() => expect(result.current.error).toBe("No se pudieron generar los testigos."));

        service.getTestigos.mockRejectedValueOnce(new SolicitudServiceError("x", 401));
        await act(() => result.current.reload());
        expect(logout).toHaveBeenCalled();
    });

    it("ignora la respuesta si se desmontó", async () => {
        let resolve!: (value: unknown) => void;
        let reject!: (value: unknown) => void;
        service.getTestigos
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        renderHook(() => useTestigos("7")).unmount();
        renderHook(() => useTestigos("8")).unmount();
        await act(async () => {
            resolve([]);
            reject(new SolicitudServiceError("x", 401));
        });
        expect(logout).not.toHaveBeenCalled();
    });
});
