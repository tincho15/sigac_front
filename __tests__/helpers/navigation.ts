import { vi } from "vitest";

// Mock de next/navigation: se usa con
// vi.mock("next/navigation", () => import("../helpers/navigation"));
export const router = {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
    forward: vi.fn(),
};

export const navigationState = {
    pathname: "/solicitudes",
    params: {} as Record<string, string>,
    search: "",
};

export function resetNavigation(pathname = "/solicitudes") {
    for (const fn of Object.values(router)) fn.mockReset();
    navigationState.pathname = pathname;
    navigationState.params = {};
    navigationState.search = "";
}

export const useRouter = () => router;
export const usePathname = () => navigationState.pathname;
export const useParams = () => navigationState.params;
export const useSearchParams = () => new URLSearchParams(navigationState.search);
