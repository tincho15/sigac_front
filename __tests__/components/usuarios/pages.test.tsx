import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ChangePasswordLayout from "@/components/usuarios/ChangePasswordLayout";
import UserForm from "@/components/usuarios/UserForm";
import UserList from "@/components/usuarios/UserList";
import type { UserListItem } from "@/hooks/useUsers";
import { authState, resetAuth } from "../../helpers/auth";
import { mockFetch, mockResponse } from "../../helpers/fetch";
import { makeUser } from "../../helpers/fixtures";
import { resetNavigation, router } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));

const changePassword = vi.hoisted(() => vi.fn());
vi.mock("@/services/users/userService", () => ({ changePassword }));

const usersHook = vi.hoisted(() => ({
    users: [] as UserListItem[],
    isLoading: false,
    loadError: "",
    fetchUsers: vi.fn(),
    updateUser: vi.fn(),
    setUserActive: vi.fn(),
    resetPassword: vi.fn(),
}));
vi.mock("@/hooks/useUsers", () => ({ default: () => usersHook }));

beforeEach(() => {
    resetAuth();
    resetNavigation();
    changePassword.mockReset();
    Object.assign(usersHook, { users: [], isLoading: false, loadError: "" });
    for (const fn of [usersHook.fetchUsers, usersHook.updateUser, usersHook.setUserActive, usersHook.resetPassword]) {
        fn.mockReset();
    }
});

describe("ChangePasswordForm", () => {
    async function fill({ current = "", nueva = "", confirm = "" }) {
        const user = userEvent.setup();
        if (current) await user.type(screen.getByPlaceholderText("Contraseña actual"), current);
        if (nueva) await user.type(screen.getByPlaceholderText("Nueva contraseña"), nueva);
        if (confirm) await user.type(screen.getByPlaceholderText("Confirmar nueva contraseña"), confirm);
        await user.click(screen.getByRole("button", { name: "Cambiar contraseña" }));
    }

    it("muestra la carga y no muestra nada sin usuario", () => {
        resetAuth({ status: "loading", user: null });
        const { rerender, container } = render(<ChangePasswordLayout />);
        expect(screen.getByRole("progressbar")).toBeInTheDocument();

        resetAuth({ status: "unauthenticated", user: null });
        rerender(<ChangePasswordLayout />);
        expect(container.querySelector("form")).toBeNull();
    });

    it.each([
        [{}, "Ingresá tu contraseña actual."],
        [{ current: "Vieja123" }, "Ingresá una nueva contraseña."],
        [{ current: "Vieja123", nueva: "Ab1" }, "al menos 8 caracteres"],
        [{ current: "Vieja123", nueva: "Aa1" + "ñ".repeat(40) }, "72 bytes"],
        [{ current: "Vieja123", nueva: "abcdefgh1" }, "una mayúscula, una minúscula y un número"],
        [{ current: "Vieja123", nueva: "Abcdefg1", confirm: "Abcdefg2" }, "Las contraseñas no coinciden."],
    ])("valida la contraseña (%#)", async (values, message) => {
        render(<ChangePasswordLayout />);
        await fill(values);
        expect(screen.getByRole("alert")).toHaveTextContent(message);
        expect(changePassword).not.toHaveBeenCalled();
    });

    it("cambia la contraseña y redirige", async () => {
        changePassword.mockResolvedValueOnce(undefined);
        render(<ChangePasswordLayout />);
        expect(screen.getByText("Ingresá tu contraseña actual y elegí una nueva.")).toBeInTheDocument();
        await fill({ current: "Vieja123", nueva: "Nueva1234", confirm: "Nueva1234" });

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/solicitudes"));
        expect(changePassword).toHaveBeenCalledWith({ currentPassword: "Vieja123", newPassword: "Nueva1234" });
    });

    it("en el cambio obligatorio no pide la contraseña actual", async () => {
        resetAuth({ user: makeUser({ debe_cambiar_password: true }) });
        changePassword.mockResolvedValueOnce(undefined);
        render(<ChangePasswordLayout />);
        expect(screen.queryByPlaceholderText("Contraseña actual")).not.toBeInTheDocument();

        await fill({ nueva: "Nueva1234", confirm: "Nueva1234" });
        await waitFor(() => expect(changePassword).toHaveBeenCalledWith({ newPassword: "Nueva1234" }));
    });

    it("avisa si no se pudo actualizar la sesión", async () => {
        changePassword.mockResolvedValueOnce(undefined);
        authState.refreshUser.mockResolvedValueOnce(false);
        render(<ChangePasswordLayout />);
        await fill({ current: "Vieja123", nueva: "Nueva1234", confirm: "Nueva1234" });
        expect(await screen.findByRole("alert")).toHaveTextContent("no se pudo actualizar la sesión");
        expect(router.replace).not.toHaveBeenCalled();
    });

    it("muestra el error del backend", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        changePassword.mockRejectedValueOnce(new Error("Contraseña actual incorrecta")).mockRejectedValueOnce("x");
        render(<ChangePasswordLayout />);
        await fill({ current: "Vieja123", nueva: "Nueva1234", confirm: "Nueva1234" });
        expect(await screen.findByRole("alert")).toHaveTextContent("Contraseña actual incorrecta");

        await userEvent.click(screen.getByRole("button", { name: "Cambiar contraseña" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cambiar la contraseña.");
    });

    it("alterna la visibilidad de las contraseñas", async () => {
        render(<ChangePasswordLayout />);
        const toggles = screen.getAllByLabelText("Mostrar contraseña");
        expect(toggles).toHaveLength(3);
        for (const toggle of toggles) {
            await userEvent.click(toggle);
        }
        expect(screen.getAllByLabelText("Ocultar contraseña")).toHaveLength(3);
        expect(screen.getByPlaceholderText("Nueva contraseña")).toHaveAttribute("type", "text");
    });
});

describe("UserForm", () => {
    it("valida, registra y muestra la contraseña temporal", async () => {
        mockFetch(mockResponse({ password: "Temp123" }, { status: 201 }));
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        render(<UserForm />);

        await userEvent.click(screen.getByRole("button", { name: "Agregar" }));
        expect(screen.getAllByText("Por favor, complete este campo")).toHaveLength(2);
        expect(screen.getByText("Por favor, seleccione un rol")).toBeInTheDocument();
        expect(screen.getByText("Seleccione un rol")).toBeInTheDocument();

        await userEvent.type(screen.getByPlaceholderText("Ingrese nombre y apellido"), "Ana");
        await userEvent.type(screen.getByPlaceholderText("usuario@ejemplo.com"), "ana@x.com");
        await userEvent.click(screen.getByRole("combobox"));
        await userEvent.click(await screen.findByRole("option", { name: "Funcionario" }));
        expect(screen.getByRole("combobox")).toHaveTextContent("Funcionario");

        await userEvent.click(screen.getByRole("button", { name: "Agregar" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Temp123")).toBeInTheDocument();

        await userEvent.click(within(dialog).getByRole("button", { name: "Copiar contraseña temporal" }));
        expect(writeText).toHaveBeenCalledWith("Temp123");
        expect(await within(dialog).findByText("¡Copiada!")).toBeInTheDocument();

        await userEvent.click(within(dialog).getByRole("button", { name: "Entendido" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("muestra el error del backend y permite cancelar", async () => {
        mockFetch(mockResponse({ message: "Correo duplicado" }, { status: 409 }));
        render(<UserForm />);
        await userEvent.type(screen.getByPlaceholderText("Ingrese nombre y apellido"), "Ana");
        await userEvent.type(screen.getByPlaceholderText("usuario@ejemplo.com"), "ana@x.com");
        await userEvent.click(screen.getByRole("combobox"));
        await userEvent.click(await screen.findByRole("option", { name: "Administrador" }));
        await userEvent.click(screen.getByRole("button", { name: "Agregar" }));

        expect(await screen.findByText("Correo duplicado")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(router.push).toHaveBeenCalledWith("/usuarios");
    });

    it("cierra el diálogo de éxito con Escape", async () => {
        mockFetch(mockResponse({ password: "P" }, { status: 201 }));
        render(<UserForm />);
        await userEvent.type(screen.getByPlaceholderText("Ingrese nombre y apellido"), "Ana");
        await userEvent.type(screen.getByPlaceholderText("usuario@ejemplo.com"), "ana@x.com");
        await userEvent.click(screen.getByRole("combobox"));
        await userEvent.click(await screen.findByRole("option", { name: "Administrador" }));
        await userEvent.click(screen.getByRole("button", { name: "Agregar" }));
        await screen.findByRole("dialog");
        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });
});

describe("UserList", () => {
    const admin: UserListItem = { id_usuario: 1, nombre: "Ana Pérez", email: "ana@example.com", activo: true, rol: "Administrador" };
    const inactivo: UserListItem = { id_usuario: 2, nombre: "Beto", email: "b@x.com", activo: false, rol: "Funcionario" };

    it("muestra la carga, el error y el listado vacío", async () => {
        usersHook.isLoading = true;
        const { rerender } = render(<UserList />);
        expect(screen.getByRole("progressbar")).toBeInTheDocument();

        Object.assign(usersHook, { isLoading: false, loadError: "Falló" });
        rerender(<UserList />);
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(usersHook.fetchUsers).toHaveBeenCalled();

        usersHook.loadError = "";
        rerender(<UserList />);
        expect(screen.getByText("No hay usuarios registrados.")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Agregar usuario" }));
        expect(router.push).toHaveBeenCalledWith("/usuarios/nuevo");
    });

    it("lista los usuarios y no permite desactivarse a uno mismo", async () => {
        usersHook.users = [admin, inactivo];
        render(<UserList />);

        expect(screen.getByText("(vos)")).toBeInTheDocument();
        expect(screen.getByText("Inactivo")).toBeInTheDocument();

        await userEvent.click(screen.getByLabelText("Acciones para Ana Pérez"));
        expect(await screen.findByRole("menuitem", { name: "Desactivar usuario" })).toHaveAttribute("aria-disabled", "true");
        await userEvent.keyboard("{Escape}");

        await userEvent.click(screen.getByLabelText("Acciones para Beto"));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Activar usuario" }));
        usersHook.setUserActive.mockResolvedValueOnce(undefined);
        await userEvent.click(await screen.findByRole("button", { name: "Activar" }));
        await waitFor(() => expect(usersHook.setUserActive).toHaveBeenCalledWith(2, true));
    });

    it("edita un usuario y refresca la sesión si es el propio", async () => {
        usersHook.users = [admin, inactivo];
        usersHook.updateUser.mockResolvedValue(undefined);
        render(<UserList />);

        await userEvent.click(screen.getByLabelText("Acciones para Ana Pérez"));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Editar usuario" }));
        const dialog = await screen.findByRole("dialog");
        await userEvent.type(within(dialog).getAllByRole("textbox")[0], " B");
        await userEvent.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));

        await waitFor(() => expect(usersHook.updateUser).toHaveBeenCalledWith(1, { nombre: "Ana Pérez B" }));
        expect(authState.refreshUser).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        await userEvent.click(screen.getByLabelText("Acciones para Beto"));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Editar usuario" }));
        const dialog2 = await screen.findByRole("dialog");
        await userEvent.type(within(dialog2).getAllByRole("textbox")[0], "x");
        await userEvent.click(within(dialog2).getByRole("button", { name: "Guardar cambios" }));
        await waitFor(() => expect(usersHook.updateUser).toHaveBeenCalledWith(2, { nombre: "Betox" }));
        expect(authState.refreshUser).toHaveBeenCalledTimes(1);
    });

    it("reinicia la contraseña", async () => {
        usersHook.users = [inactivo];
        usersHook.resetPassword.mockResolvedValue("Temp1");
        render(<UserList />);

        await userEvent.click(screen.getByLabelText("Acciones para Beto"));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Reiniciar contraseña" }));
        expect(await screen.findByText("Temp1")).toBeInTheDocument();
        expect(usersHook.resetPassword).toHaveBeenCalledWith("b@x.com");

        await userEvent.click(screen.getByRole("button", { name: "Entendido" }));
        await waitFor(() => expect(screen.queryByText("Temp1")).not.toBeInTheDocument());
    });
});
