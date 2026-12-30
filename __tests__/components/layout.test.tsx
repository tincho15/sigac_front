import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ThemeRegistry from "@/components/ThemeRegistry";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import MainLayout from "@/components/layout/MainLayout";
import Sidebar from "@/components/layout/Sidebar";
import { authState, resetAuth } from "../helpers/auth";
import { makeUser } from "../helpers/fixtures";
import { navigationState, resetNavigation, router } from "../helpers/navigation";

vi.mock("next/navigation", () => import("../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../helpers/auth"));

beforeEach(() => {
    resetAuth();
    resetNavigation();
});

describe("ThemeRegistry", () => {
    it("renderiza los hijos con el tema", () => {
        render(
            <ThemeRegistry>
                <p>hola</p>
            </ThemeRegistry>
        );
        expect(screen.getByText("hola")).toBeInTheDocument();
    });
});

describe("ConfirmDialog", () => {
    it("confirma y cancela", async () => {
        const onConfirm = vi.fn();
        const onCancel = vi.fn();
        render(
            <ConfirmDialog open title="¿Seguro?" description="Detalle" onConfirm={onConfirm} onCancel={onCancel} />
        );

        expect(screen.getByText("Detalle")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
        await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        await userEvent.keyboard("{Escape}");

        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onCancel).toHaveBeenCalledTimes(2);
    });

    it("no se cierra mientras procesa", async () => {
        const onCancel = vi.fn();
        render(
            <ConfirmDialog
                open
                loading
                title="T"
                description="D"
                confirmText="Sí"
                cancelText="No"
                onConfirm={vi.fn()}
                onCancel={onCancel}
            />
        );
        expect(screen.getByRole("button", { name: "Procesando..." })).toBeDisabled();
        await userEvent.keyboard("{Escape}");
        expect(onCancel).not.toHaveBeenCalled();
    });
});

describe("Sidebar", () => {
    it("muestra los ítems según el rol y marca el activo", () => {
        navigationState.pathname = "/solicitudes/5";
        render(<Sidebar />);

        expect(screen.getByRole("link", { name: "Métricas" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Solicitudes" })).toHaveClass("Mui-selected");
        expect(screen.getByRole("link", { name: "Expedientes" })).toHaveAttribute("href", "/expedientes");
        expect(screen.getByRole("link", { name: "Transferencias" })).toHaveAttribute("href", "/transferencias");
        expect(screen.getByRole("link", { name: "Usuarios" })).not.toHaveClass("Mui-selected");
        expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
        expect(screen.getByText("Administrador")).toBeInTheDocument();
    });

    it("oculta los ítems restringidos y muestra valores por defecto sin usuario", () => {
        resetAuth({ user: null });
        render(<Sidebar />);
        expect(screen.queryByRole("link", { name: "Métricas" })).not.toBeInTheDocument();
        expect(screen.getByText("Usuario")).toBeInTheDocument();
        expect(screen.getByText("Cuenta activa")).toBeInTheDocument();
    });

    it("oculta Métricas a los funcionarios y avisa al navegar", async () => {
        resetAuth({ user: makeUser({ rol: { id_rol: 2, nombre: "Funcionario" } }) });
        const onNavigate = vi.fn();
        render(<Sidebar onNavigate={onNavigate} />);
        expect(screen.queryByRole("link", { name: "Métricas" })).not.toBeInTheDocument();

        const link = screen.getByRole("link", { name: "Usuarios" });
        link.addEventListener("click", (e) => e.preventDefault());
        await userEvent.click(link);
        expect(onNavigate).toHaveBeenCalled();
    });

    it("cierra la sesión tras confirmar", async () => {
        const onNavigate = vi.fn();
        render(<Sidebar onNavigate={onNavigate} />);

        await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
        const dialog = screen.getByRole("dialog");
        await userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
        await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cerrar sesión" }));

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
        expect(authState.logout).toHaveBeenCalled();
        expect(onNavigate).toHaveBeenCalled();
    });

    it("redirige al login aunque falle el cierre de sesión", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        resetAuth({ logout: vi.fn().mockRejectedValue(new Error("x")) });
        render(<Sidebar />);

        await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
        await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cerrar sesión" }));
        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    });
});

describe("MainLayout", () => {
    it("muestra el contenido y abre/cierra el menú en celular", async () => {
        render(
            <MainLayout>
                <p>página</p>
            </MainLayout>
        );
        expect(screen.getByText("página")).toBeInTheDocument();

        // Con el menú abierto hay dos Sidebar (el permanente y el del Drawer) y
        // el resto de la página queda oculto para la accesibilidad
        const links = () => screen.queryAllByRole("link", { name: "Solicitudes", hidden: true });
        const pageAccessible = () => screen.getByText("página").closest("[aria-hidden=\"true\"]") === null;
        expect(links()).toHaveLength(1);

        await userEvent.click(screen.getByLabelText("Abrir menú"));
        await waitFor(() => expect(links()).toHaveLength(2));
        expect(pageAccessible()).toBe(false);
        const link = links()[1];
        link.addEventListener("click", (e) => e.preventDefault());
        fireEvent.click(link);
        await waitFor(() => expect(pageAccessible()).toBe(true), { timeout: 3000 });

        await userEvent.click(screen.getByLabelText("Abrir menú"));
        await waitFor(() => expect(pageAccessible()).toBe(false));
        fireEvent.keyDown(links()[1], { key: "Escape" });
        await waitFor(() => expect(pageAccessible()).toBe(true), { timeout: 3000 });
    });
});
