import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PrivateGuard from "@/components/auth/PrivateGuard";
import RoleGuard from "@/components/auth/RoleGuard";
import { authState, resetAuth } from "../../helpers/auth";
import { makeUser } from "../../helpers/fixtures";
import { navigationState, resetNavigation, router } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));
vi.mock("@/components/layout/MainLayout", () => ({
    default: ({ children }: { children: React.ReactNode }) => <div data-testid="main-layout">{children}</div>,
}));

beforeEach(() => {
    resetAuth();
    resetNavigation();
});

const renderGuard = () =>
    render(
        <PrivateGuard>
            <p>contenido</p>
        </PrivateGuard>
    );

describe("PrivateGuard", () => {
    it("muestra la carga mientras se verifica la sesión", () => {
        resetAuth({ status: "loading", user: null });
        renderGuard();
        expect(screen.getByRole("status")).toBeInTheDocument();
    });

    it("permite reintentar si falló la verificación", async () => {
        resetAuth({ status: "error", user: null });
        const { rerender } = renderGuard();
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(authState.refreshUser).toHaveBeenCalled();

        authState.isRetrying = true;
        rerender(
            <PrivateGuard>
                <p>contenido</p>
            </PrivateGuard>
        );
        expect(screen.getByRole("button", { name: "Reintentando..." })).toBeDisabled();
    });

    it("redirige al login sin sesión", () => {
        resetAuth({ status: "unauthenticated", user: null });
        const { container } = renderGuard();
        expect(container).toBeEmptyDOMElement();
        expect(router.replace).toHaveBeenCalledWith("/login");
    });

    it("muestra el contenido con sesión y sin pasos pendientes", () => {
        renderGuard();
        expect(screen.getByTestId("main-layout")).toHaveTextContent("contenido");
        expect(router.replace).not.toHaveBeenCalled();
    });

    it("redirige al paso obligatorio pendiente", () => {
        resetAuth({ user: makeUser({ debe_activar_2fa: true }) });
        const { container } = renderGuard();
        expect(container).toBeEmptyDOMElement();
        expect(router.replace).toHaveBeenCalledWith("/activar-2fa");
    });

    it("muestra la página del paso obligatorio pendiente", () => {
        resetAuth({ user: makeUser({ debe_cambiar_password: true }) });
        navigationState.pathname = "/change-password";
        renderGuard();
        expect(screen.getByText("contenido")).toBeInTheDocument();
    });

    it("saca de una página obligatoria si no hay pasos pendientes", () => {
        navigationState.pathname = "/activar-2fa";
        renderGuard();
        expect(router.replace).toHaveBeenCalledWith("/solicitudes");
    });

    it("no muestra nada si está autenticado sin usuario", () => {
        resetAuth({ user: null });
        const { container } = renderGuard();
        expect(container).toBeEmptyDOMElement();
    });
});

describe("RoleGuard", () => {
    const renderRole = () =>
        render(
            <RoleGuard allowedRoles={["Administrador"]}>
                <p>admin</p>
            </RoleGuard>
        );

    it("muestra el contenido si el rol está permitido", () => {
        renderRole();
        expect(screen.getByText("admin")).toBeInTheDocument();
    });

    it("redirige si el rol no está permitido", () => {
        resetAuth({ user: makeUser({ rol: { id_rol: 2, nombre: "Funcionario" } }) });
        const { container } = renderRole();
        expect(container).toBeEmptyDOMElement();
        expect(router.replace).toHaveBeenCalledWith("/solicitudes");
    });

    it("no muestra nada mientras no hay sesión", () => {
        resetAuth({ status: "loading", user: null });
        const { container } = renderRole();
        expect(container).toBeEmptyDOMElement();
        expect(router.replace).not.toHaveBeenCalled();
    });
});
