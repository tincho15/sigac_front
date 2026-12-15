import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/components/auth/AuthContext";
import { mockFetch, mockResponse } from "../../helpers/fetch";
import { makeUser } from "../../helpers/fixtures";

const logoutService = vi.hoisted(() => vi.fn());
vi.mock("@/services/auth/authService", () => ({ logout: logoutService }));

const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe("AuthContext", () => {
    it("useAuth exige un AuthProvider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
    });

    it("recupera la sesión al iniciar", async () => {
        const user = makeUser();
        mockFetch(mockResponse({ status: "success", user }));
        const { result } = renderHook(() => useAuth(), { wrapper });

        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("authenticated"));
        expect(result.current.user).toEqual(user);
    });

    it.each([
        ["401", mockResponse({}, { status: 401 }), "unauthenticated"],
        ["500", mockResponse({}, { status: 500 }), "error"],
        ["respuesta inválida", mockResponse({ status: "error" }), "error"],
    ])("con %s queda en %s", async (_, response, expected) => {
        mockFetch(response);
        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.status).toBe(expected));
        expect(result.current.user).toBeNull();
    });

    it("queda en error si falla la conexión", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.status).toBe("error"));
    });

    it("login, updateUser, refreshUser y logout actualizan el estado", async () => {
        const user = makeUser();
        mockFetch(mockResponse({}, { status: 401 }), mockResponse({ status: "success", user }));
        logoutService.mockRejectedValueOnce(new Error("x"));
        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.status).toBe("unauthenticated"));

        act(() => result.current.login(user));
        expect(result.current).toMatchObject({ status: "authenticated", user });

        const updated = makeUser({ nombre: "Otra" });
        act(() => result.current.updateUser(updated));
        expect(result.current.user?.nombre).toBe("Otra");

        let ok = false;
        await act(async () => {
            ok = await result.current.refreshUser();
        });
        expect(ok).toBe(true);
        expect(result.current.isRetrying).toBe(false);

        // logout limpia la sesión aunque falle el servicio
        await act(async () => {
            await result.current.logout().catch(() => {});
        });
        expect(result.current).toMatchObject({ status: "unauthenticated", user: null });
    });

    it("no actualiza el estado si se desmontó antes de recuperar la sesión", async () => {
        let resolve!: (r: Response) => void;
        vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise((r) => (resolve = r))));
        const { unmount } = render(
            <AuthProvider>
                <span>hijo</span>
            </AuthProvider>
        );
        expect(screen.getByText("hijo")).toBeInTheDocument();
        unmount();
        await act(async () => resolve(mockResponse({ status: "success", user: makeUser() })));
    });
});
