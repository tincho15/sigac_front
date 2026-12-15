import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { makeTransferenciaListItem } from "../helpers/fixtures";

const logout = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const getTransferencias = vi.hoisted(() => vi.fn());
vi.mock("@/services/transferencias/transferenciaService", () => ({ getTransferencias }));

const { default: useTransferencias } = await import("@/hooks/useTransferencias");

const page = (n: number, totalPages = 3) => ({
    status: "success",
    total: 25,
    page: n,
    limit: 10,
    totalPages,
    transferencias: [
        makeTransferenciaListItem({ id_transferencia: n }),
        makeTransferenciaListItem({ id_transferencia: 100 + n }),
    ],
});

beforeEach(() => {
    logout.mockReset();
    getTransferencias.mockReset();
});

describe("useTransferencias", () => {
    it("carga la primera página y navega entre páginas", async () => {
        getTransferencias.mockImplementation(async (n: number) => page(n));
        const { result } = renderHook(() => useTransferencias());

        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current).toMatchObject({ total: 25, page: 1, totalPages: 3, pageSize: 10 });
        expect(result.current.transferencias).toHaveLength(2);

        // No se puede ir antes de la primera página
        act(() => result.current.previousPage());
        expect(result.current.status).toBe("success");

        act(() => result.current.nextPage());
        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.page).toBe(2));
        await waitFor(() => expect(result.current.status).toBe("success"));

        act(() => result.current.previousPage());
        await waitFor(() => expect(result.current.page).toBe(1));
        expect(getTransferencias).toHaveBeenLastCalledWith(1, 10, {});
    });

    it("no pasa de la última página", async () => {
        getTransferencias.mockResolvedValue(page(1, 1));
        const { result } = renderHook(() => useTransferencias());
        await waitFor(() => expect(result.current.status).toBe("success"));

        act(() => result.current.nextPage());
        expect(result.current.status).toBe("success");
        expect(getTransferencias).toHaveBeenCalledTimes(1);
    });

    it("aplica filtros y vuelve a la primera página", async () => {
        getTransferencias.mockImplementation(async (n: number) => page(n));
        const { result } = renderHook(() => useTransferencias());
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.hayFiltros).toBe(false);

        act(() => result.current.nextPage());
        await waitFor(() => expect(result.current.page).toBe(2));

        act(() => result.current.aplicarFiltros({ id_juzgado: 4, fecha_desde: "2026-01-01" }));
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.page).toBe(1);
        expect(result.current.hayFiltros).toBe(true);
        expect(getTransferencias).toHaveBeenLastCalledWith(1, 10, {
            id_juzgado: 4,
            fecha_desde: "2026-01-01",
        });
    });

    it("informa error y permite reintentar", async () => {
        getTransferencias.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(page(1));
        const { result } = renderHook(() => useTransferencias());
        await waitFor(() => expect(result.current.status).toBe("error"));

        act(() => result.current.retry());
        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(logout).not.toHaveBeenCalled();
    });

    it("cierra la sesión si venció", async () => {
        getTransferencias.mockRejectedValueOnce(new SessionExpiredError());
        renderHook(() => useTransferencias());
        await waitFor(() => expect(logout).toHaveBeenCalled());
    });

    it("ignora respuestas que llegan después de desmontar", async () => {
        let resolve!: (value: unknown) => void;
        let reject!: (value: unknown) => void;
        getTransferencias
            .mockReturnValueOnce(new Promise((r) => (resolve = r)))
            .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        renderHook(() => useTransferencias()).unmount();
        renderHook(() => useTransferencias()).unmount();
        await act(async () => {
            resolve(page(1));
            reject(new SessionExpiredError());
        });
        expect(logout).not.toHaveBeenCalled();
    });
});
