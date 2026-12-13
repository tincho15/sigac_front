import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch, mockFetchByUrl, mockResponse } from "../helpers/fetch";

const logout = vi.fn();
const refreshUser = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout, refreshUser }) }));

const { default: useTwoFactorSettings } = await import("@/hooks/useTwoFactorSettings");

beforeEach(() => {
    logout.mockReset();
    refreshUser.mockReset();
});

async function renderWithStatus(statusResponse: Response, ...rest: Response[]) {
    const fetchMock = mockFetch(statusResponse, ...rest);
    const hook = renderHook(() => useTwoFactorSettings());
    await waitFor(() => expect(hook.result.current.status).not.toBe("loading"));
    return { ...hook, fetchMock };
}

describe("useTwoFactorSettings", () => {
    it("consulta el estado inicial", async () => {
        const { result, fetchMock } = await renderWithStatus(mockResponse({ enabled: true }));
        expect(result.current.status).toBe("enabled");
        expect(fetchMock).toHaveBeenCalledWith("/api/auth/2fa/status", {
            method: "GET",
            headers: { "Content-Type": "application/json" },
            body: undefined,
            cache: "no-store",
        });
    });

    it("marca error si la consulta falla o no se puede conectar", async () => {
        const { result } = await renderWithStatus(mockResponse({}, { status: 500 }));
        expect(result.current.status).toBe("error");

        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
        const { result: r2 } = renderHook(() => useTwoFactorSettings());
        await waitFor(() => expect(r2.current.status).toBe("error"));
    });

    it("cierra la sesión si el backend responde 401", async () => {
        const { result } = await renderWithStatus(mockResponse({}, { status: 401 }));
        expect(result.current.status).toBe("unauthenticated");
        expect(logout).toHaveBeenCalled();
    });

    it("activa la verificación en dos pasos", async () => {
        const { result, fetchMock } = await renderWithStatus(
            mockResponse({ enabled: false }),
            mockResponse({ qrCode: "data:qr", secret: "ABC" }),
            mockResponse({ status: "success" })
        );
        expect(result.current.status).toBe("disabled");

        await act(() => result.current.startSetup());
        expect(result.current.status).toBe("enrolling");
        expect(result.current.enrollment).toEqual({ qrCode: "data:qr", secret: "ABC" });
        expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: "POST", body: "{}" });

        let ok = false;
        await act(async () => {
            ok = await result.current.confirmEnable("123456");
        });
        expect(ok).toBe(true);
        expect(result.current.status).toBe("enabled");
        expect(result.current.enrollment).toBeNull();
        expect(result.current.success).toMatch(/activada/);
        expect(refreshUser).toHaveBeenCalled();
    });

    it("cancela la activación", async () => {
        const { result } = await renderWithStatus(
            mockResponse({ enabled: false }),
            mockResponse({ qrCode: "q", secret: "s" })
        );
        await act(() => result.current.startSetup());
        act(() => result.current.cancelSetup());
        expect(result.current.status).toBe("disabled");
        expect(result.current.enrollment).toBeNull();
    });

    it("muestra el primer error de validación, el mensaje o el genérico", async () => {
        const { result } = await renderWithStatus(
            mockResponse({ enabled: false }),
            mockResponse({ errors: ["Código inválido", "otro"] }, { status: 400 }),
            mockResponse({ message: "Ya activa" }, { status: 409 }),
            mockResponse(null, { status: 500, json: false })
        );

        await act(() => result.current.startSetup());
        expect(result.current.error).toBe("Código inválido");

        let ok = true;
        await act(async () => {
            ok = await result.current.confirmEnable("123456");
        });
        expect(ok).toBe(false);
        expect(result.current.error).toBe("Ya activa");

        await act(async () => {
            await result.current.disable("pw", "123456");
        });
        expect(result.current.error).toBe("No se pudo desactivar la verificación en dos pasos.");
        expect(result.current.busy).toBe(false);
    });

    it("informa un error de conexión en las acciones", async () => {
        let first = true;
        mockFetchByUrl(() => {
            if (first) {
                first = false;
                return mockResponse({ enabled: true });
            }
            throw new Error("down");
        });
        const { result } = renderHook(() => useTwoFactorSettings());
        await waitFor(() => expect(result.current.status).toBe("enabled"));

        await act(async () => {
            await result.current.disable("pw", "123456");
        });
        expect(result.current.error).toBe("No se pudo conectar con el servidor.");
    });

    it("desactiva la verificación y maneja la sesión vencida en una acción", async () => {
        const { result } = await renderWithStatus(
            mockResponse({ enabled: true }),
            mockResponse({ status: "success" }),
            mockResponse({}, { status: 401 })
        );

        await act(async () => {
            await result.current.disable("pw", "123456");
        });
        expect(result.current.status).toBe("disabled");
        expect(result.current.success).toMatch(/desactivada/);
        expect(refreshUser).toHaveBeenCalled();

        await act(() => result.current.startSetup());
        expect(result.current.status).toBe("unauthenticated");
        await waitFor(() => expect(logout).toHaveBeenCalled());
    });

    it("ignora la respuesta del estado si se desmontó", async () => {
        let resolve!: (value: Response) => void;
        let reject!: (value: unknown) => void;
        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockReturnValueOnce(new Promise((r) => (resolve = r)))
                .mockReturnValueOnce(new Promise((_, r) => (reject = r)))
        );
        renderHook(() => useTwoFactorSettings()).unmount();
        renderHook(() => useTwoFactorSettings()).unmount();
        await act(async () => {
            resolve(mockResponse({}, { status: 401 }));
            reject(new Error("x"));
        });
        expect(logout).not.toHaveBeenCalled();
    });
});
