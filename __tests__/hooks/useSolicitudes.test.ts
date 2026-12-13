import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { makeSolicitud } from "../helpers/fixtures";

const logout = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const service = vi.hoisted(() => ({ getSolicitudes: vi.fn(), updateEstadoSolicitud: vi.fn() }));
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...service,
}));

const { default: useSolicitudes } = await import("@/hooks/useSolicitudes");

const page = (n: number, totalPages = 3) => ({
    status: "success",
    total: 25,
    page: n,
    limit: 10,
    totalPages,
    solicitudes: [makeSolicitud({ id_solicitud: n }), makeSolicitud({ id_solicitud: 100 + n })],
});

beforeEach(() => {
    logout.mockReset();
    service.getSolicitudes.mockReset();
    service.updateEstadoSolicitud.mockReset();
});

describe("useSolicitudes", () => {
    it("carga la primera página y navega entre páginas", async () => {
        service.getSolicitudes.mockImplementation(async (n: number) => page(n));
        const { result } = renderHook(() => useSolicitudes());

        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current).toMatchObject({ total: 25, page: 1, totalPages: 3, pageSize: 10 });

        // No se puede ir antes de la primera página
        act(() => result.current.previousPage());
        expect(result.current.status).toBe("success");

        act(() => result.current.nextPage());
        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.page).toBe(2));
        await waitFor(() => expect(result.current.status).toBe("success"));

        act(() => result.current.previousPage());
        await waitFor(() => expect(result.current.page).toBe(1));
        expect(service.getSolicitudes).toHaveBeenLastCalledWith(1, 10, {});
    });

    it("aplica filtros y vuelve a la primera página", async () => {
        service.getSolicitudes.mockImplementation(async (n: number) => page(n));
        const { result } = renderHook(() => useSolicitudes());
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.hayFiltros).toBe(false);

        act(() => result.current.aplicarFiltros({ id_estado: [1], iue: "" }));
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.hayFiltros).toBe(true);
        expect(service.getSolicitudes).toHaveBeenLastCalledWith(1, 10, { id_estado: [1], iue: "" });
    });

    it("informa error y permite reintentar", async () => {
        service.getSolicitudes.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(page(1));
        const { result } = renderHook(() => useSolicitudes());
        await waitFor(() => expect(result.current.status).toBe("error"));

        act(() => result.current.retry());
        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("success"));
    });

    it("cierra la sesión si venció", async () => {
        service.getSolicitudes.mockRejectedValueOnce(new SessionExpiredError());
        renderHook(() => useSolicitudes());
        await waitFor(() => expect(logout).toHaveBeenCalled());
    });

    it("ignora respuestas que llegan después de desmontar", async () => {
        let resolve!: (value: unknown) => void;
        let reject!: (value: unknown) => void;
        service.getSolicitudes
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        renderHook(() => useSolicitudes()).unmount();
        renderHook(() => useSolicitudes()).unmount();
        await act(async () => {
            resolve(page(1));
            reject(new SessionExpiredError());
        });
        expect(logout).not.toHaveBeenCalled();
    });

    it("actualiza el estado y el asignado de una fila", async () => {
        service.getSolicitudes.mockResolvedValue(page(1));
        service.updateEstadoSolicitud.mockResolvedValueOnce({
            id_solicitud: 1,
            fecha_fin: "2026-02-01",
            estado: { id_estado: 3, nombre: "Finalizada" },
        });
        const { result } = renderHook(() => useSolicitudes());
        await waitFor(() => expect(result.current.status).toBe("success"));

        await act(() => result.current.updateEstado(1, 3));
        expect(result.current.solicitudes[0]).toMatchObject({
            estado: { id_estado: 3, nombre: "Finalizada" },
            fecha_fin: "2026-02-01",
        });
        expect(result.current.solicitudes[1].estado.nombre).toBe("Pendiente");

        act(() => result.current.updateAsignado(101, { id_usuario: 2, nombre: "Bruno" }));
        expect(result.current.solicitudes[1].asignado).toEqual({ id_usuario: 2, nombre: "Bruno" });
        expect(result.current.solicitudes[0].asignado).toBeNull();
    });

    it("propaga los errores al actualizar el estado y cierra la sesión si venció", async () => {
        service.getSolicitudes.mockResolvedValue(page(1));
        const { result } = renderHook(() => useSolicitudes());
        await waitFor(() => expect(result.current.status).toBe("success"));

        service.updateEstadoSolicitud.mockRejectedValueOnce(new Error("x"));
        await expect(result.current.updateEstado(1, 2)).rejects.toThrow("x");
        expect(logout).not.toHaveBeenCalled();

        service.updateEstadoSolicitud.mockRejectedValueOnce(new SessionExpiredError());
        await expect(result.current.updateEstado(1, 2)).rejects.toBeInstanceOf(SessionExpiredError);
        expect(logout).toHaveBeenCalled();
    });
});
