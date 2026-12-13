import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import EditUserDialog from "@/components/usuarios/EditUserDialog";
import ResetPasswordDialog from "@/components/usuarios/ResetPasswordDialog";
import ToggleUserStatusDialog from "@/components/usuarios/ToggleUserStatusDialog";
import type { UserListItem } from "@/hooks/useUsers";

const user: UserListItem = { id_usuario: 3, nombre: "Ana", email: "ana@x.com", activo: true, rol: "Funcionario" };

describe("EditUserDialog", () => {
    function renderDialog(onSave = vi.fn().mockResolvedValue(undefined), u = user) {
        const onClose = vi.fn();
        render(<EditUserDialog user={u} onClose={onClose} onSave={onSave} />);
        const [nombre, email] = screen.getAllByRole("textbox");
        return { onClose, onSave, nombre, email };
    }

    it("cierra sin guardar si no hubo cambios", async () => {
        const { onClose, onSave } = renderDialog();
        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        expect(onSave).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });

    it("valida los campos", async () => {
        const { nombre, email, onSave } = renderDialog();
        await userEvent.clear(nombre);
        await userEvent.clear(email);
        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        expect(screen.getAllByText("Por favor, complete este campo")).toHaveLength(2);

        await userEvent.type(nombre, "Ana");
        await userEvent.type(email, "invalido");
        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        expect(screen.getByText("Formato de correo electrónico no válido")).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it("exige un rol si el usuario no tiene uno conocido", async () => {
        const { onSave } = renderDialog(undefined, { ...user, rol: "Otro" });
        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        expect(screen.getByText("Por favor, seleccione un rol")).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it("envía solo los campos que cambiaron", async () => {
        const { nombre, email, onSave, onClose } = renderDialog();
        await userEvent.clear(nombre);
        await userEvent.type(nombre, "Ana María ");
        await userEvent.clear(email);
        await userEvent.type(email, "ANA@x.com");

        await userEvent.click(screen.getByRole("combobox"));
        await userEvent.click(await screen.findByRole("option", { name: "Administrador" }));

        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(onSave).toHaveBeenCalledWith({ nombre: "Ana María", id_rol: 1 });
    });

    it("envía el correo si cambió", async () => {
        const { email, onSave } = renderDialog();
        await userEvent.clear(email);
        await userEvent.type(email, "otra@x.com");
        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        await waitFor(() => expect(onSave).toHaveBeenCalledWith({ email: "otra@x.com" }));
    });

    it("muestra el error al guardar", async () => {
        const onSave = vi.fn().mockRejectedValueOnce(new Error("Correo duplicado")).mockRejectedValueOnce("x");
        const { nombre, onClose } = renderDialog(onSave);
        await userEvent.type(nombre, "x");

        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        expect(await screen.findByText("Correo duplicado")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
        expect(await screen.findByText("No se pudo actualizar el usuario.")).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();

        await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(onClose).toHaveBeenCalled();
    });
});

describe("ResetPasswordDialog", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("muestra la contraseña temporal y permite copiarla", async () => {
        const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("x"));
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        const onReset = vi.fn().mockResolvedValue("Temp123");
        const onClose = vi.fn();
        render(<ResetPasswordDialog user={user} onClose={onClose} onReset={onReset} />);

        expect(screen.getByText("Reiniciando contraseña...")).toBeInTheDocument();
        expect(await screen.findByText("Temp123")).toBeInTheDocument();
        expect(screen.getByText("Contraseña reiniciada correctamente")).toBeInTheDocument();
        expect(onReset).toHaveBeenCalledWith("ana@x.com");

        vi.useFakeTimers({ shouldAdvanceTime: true });
        await userEvent.click(screen.getByRole("button", { name: "Copiar contraseña temporal" }));
        expect(writeText).toHaveBeenCalledWith("Temp123");
        expect(screen.getByText("¡Copiada!")).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(2000));
        expect(screen.getByText("Copiar")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Copiar contraseña temporal" }));
        expect(screen.getByText("Copiar")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Entendido" }));
        expect(onClose).toHaveBeenCalled();
    });

    it("muestra el error si no se pudo reiniciar", async () => {
        const onReset = vi.fn().mockRejectedValue(new Error("Sin permisos"));
        render(<ResetPasswordDialog user={user} onClose={vi.fn()} onReset={onReset} />);
        expect(await screen.findByText("Sin permisos")).toBeInTheDocument();
        expect(screen.getByText("No se pudo reiniciar la contraseña")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Cerrar" })).toBeEnabled();
    });

    it("usa un mensaje genérico si el error no es un Error", async () => {
        const onReset = vi.fn().mockRejectedValue("x");
        render(<ResetPasswordDialog user={user} onClose={vi.fn()} onReset={onReset} />);
        expect(await screen.findAllByText("No se pudo reiniciar la contraseña.")).toHaveLength(1);
    });
});

describe("ToggleUserStatusDialog", () => {
    it("desactiva un usuario activo", async () => {
        const onConfirm = vi.fn().mockResolvedValue(undefined);
        const onClose = vi.fn();
        render(<ToggleUserStatusDialog user={user} onClose={onClose} onConfirm={onConfirm} />);

        expect(screen.getByText("Desactivar usuario")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Desactivar" }));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(onConfirm).toHaveBeenCalled();
    });

    it("activa un usuario inactivo y muestra los errores", async () => {
        const onConfirm = vi.fn().mockRejectedValueOnce(new Error("Falló")).mockRejectedValueOnce("x");
        const onClose = vi.fn();
        render(<ToggleUserStatusDialog user={{ ...user, activo: false }} onClose={onClose} onConfirm={onConfirm} />);

        expect(screen.getByText("Activar usuario")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Activar" }));
        expect(await screen.findByText("Falló")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Activar" }));
        expect(await screen.findByText("No se pudo activar el usuario.")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(onClose).toHaveBeenCalled();
    });
});
