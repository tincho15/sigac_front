import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { makeExpedienteListItem } from "../helpers/fixtures";

const logout = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const getExpedientes = vi.hoisted(() => vi.fn());
vi.mock("@/services/expedientes/expedienteService", () => ({ getExpedientes }));

const { default: useExpedientes } = await import("@/hooks/useExpedientes");

const page = (n: number, totalPages = 3) => ({
    status: "success",
    total: 25,
    page: n,
    limit: 10,
    totalPages,
    expedientes: [
        makeExpedienteListItem({ id_expediente: n }),
        makeExpedienteListItem({ id_expediente: 100 + n }),
    ],
});

beforeEach(() => {
    logout.mockReset();
    getExpedientes.mockReset();
});

describe("useExpedientes", () => {
    it("carga la primera página y navega entre páginas", async () => {
        getExpedientes.mockImplementation(async (n: number) => page(n));
        const { result } = renderHook(() => useExpedientes());

        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current).toMatchObject({ total: 25, page: 1, totalPages: 3, pageSize: 10 });
        expect(result.current.expedientes).toHaveLength(2);

        // No se puede ir antes de la primera página
        act(() => result.current.previousPage());
        expect(result.current.status).toBe("success");

        act(() => result.current.nextPage());
        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.page).toBe(2));
        await waitFor(() => expect(result.current.status).toBe("success"));

        act(() => result.current.previousPage());
        await waitFor(() => expect(result.current.page).toBe(1));
        expect(getExpedientes).toHaveBeenLastCalledWith(1, 10, {});
    });

    it("no pasa de la última página", async () => {
        getExpedientes.mockResolvedValue(page(1, 1));
        const { result } = renderHook(() => useExpedientes());
        await waitFor(() => expect(result.current.status).toBe("success"));

        act(() => result.current.nextPage());
        expect(result.current.status).toBe("success");
        expect(getExpedientes).toHaveBeenCalledTimes(1);
    });

    it("si la página dejó de existir, muestra la última disponible", async () => {
        getExpedientes.mockResolvedValueOnce(page(1, 2));
        const { result } = renderHook(() => useExpedientes());
        await waitFor(() => expect(result.current.status).toBe("success"));

        getExpedientes
            .mockResolvedValueOnce({ ...page(2, 1), total: 10, expedientes: [] })
            .mockResolvedValueOnce({ ...page(1, 1), total: 10 });
        act(() => result.current.nextPage());

        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current).toMatchObject({ page: 1, total: 10 });
        expect(result.current.expedientes).toHaveLength(2);
        expect(getExpedientes).toHaveBeenLastCalledWith(1, 10, {});
    });

    it("aplica filtros y vuelve a la primera página", async () => {
        getExpedientes.mockImplementation(async (n: number) => page(n));
        const { result } = renderHook(() => useExpedientes());
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.hayFiltros).toBe(false);

        act(() => result.current.nextPage());
        await waitFor(() => expect(result.current.page).toBe(2));

        act(() => result.current.aplicarFiltros({ id_juzgado: 4, iue: "2-1" }));
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.page).toBe(1);
        expect(result.current.hayFiltros).toBe(true);
        expect(getExpedientes).toHaveBeenLastCalledWith(1, 10, {
            id_juzgado: 4,
            iue: "2-1",
        });
    });

    it("informa error y permite reintentar", async () => {
        getExpedientes.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(page(1));
        const { result } = renderHook(() => useExpedientes());
        await waitFor(() => expect(result.current.status).toBe("error"));

        act(() => result.current.retry());
        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(logout).not.toHaveBeenCalled();
    });

    it("cierra la sesión si venció", async () => {
        getExpedientes.mockRejectedValueOnce(new SessionExpiredError());
        renderHook(() => useExpedientes());
        await waitFor(() => expect(logout).toHaveBeenCalled());
    });

    it("ignora respuestas que llegan después de desmontar", async () => {
        let resolve!: (value: unknown) => void;
        let reject!: (value: unknown) => void;
        getExpedientes
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        renderHook(() => useExpedientes()).unmount();
        renderHook(() => useExpedientes()).unmount();
        await act(async () => {
            resolve(page(1));
            reject(new SessionExpiredError());
        });
        expect(logout).not.toHaveBeenCalled();
    });
});
