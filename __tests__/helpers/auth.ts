import { vi } from "vitest";
import type { AuthStatus, AuthUser } from "@/components/auth/AuthContext";
import { makeUser } from "./fixtures";

// Mock del AuthContext: se usa con
// vi.mock("@/components/auth/AuthContext", () => import("../helpers/auth"));
export const authState = {
    user: makeUser() as AuthUser | null,
    status: "authenticated" as AuthStatus,
    isRetrying: false,
    login: vi.fn(),
    logout: vi.fn(),
    updateUser: vi.fn(),
    refreshUser: vi.fn(),
};

export function resetAuth(overrides: Partial<typeof authState> = {}) {
    authState.user = makeUser();
    authState.status = "authenticated";
    authState.isRetrying = false;
    authState.login = vi.fn();
    authState.logout = vi.fn().mockResolvedValue(undefined);
    authState.updateUser = vi.fn();
    authState.refreshUser = vi.fn().mockResolvedValue(true);
    Object.assign(authState, overrides);
}

export const useAuth = () => authState;
export const AuthProvider = ({ children }: { children: React.ReactNode }) => children;
