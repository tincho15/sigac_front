import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TwoFactorSettings from "@/components/cuenta/TwoFactorSettings";

const hook = vi.hoisted(() => ({
    status: "loading",
    enrollment: null as { qrCode: string; secret: string } | null,
    busy: false,
    error: "",
    success: "",
    startSetup: vi.fn(),
    cancelSetup: vi.fn(),
    confirmEnable: vi.fn(),
    disable: vi.fn(),
}));
vi.mock("@/hooks/useTwoFactorSettings", () => ({ default: () => hook }));

beforeEach(() => {
    Object.assign(hook, { status: "loading", enrollment: null, busy: false, error: "", success: "" });
    hook.startSetup.mockReset();
    hook.cancelSetup.mockReset();
    hook.confirmEnable.mockReset();
    hook.disable.mockReset();
});

describe("TwoFactorSettings", () => {
    it("muestra la carga y el encabezado de la página de cuenta", () => {
        render(<TwoFactorSettings />);
        expect(screen.getByText("Seguridad")).toBeInTheDocument();
        expect(screen.getByRole("progressbar")).toBeInTheDocument();
    });

    it("muestra el aviso de activación obligatoria", () => {
        render(<TwoFactorSettings mandatory />);
        expect(screen.getByText("Activá la verificación en dos pasos")).toBeInTheDocument();
    });

    it("muestra sesión vencida y error de consulta", () => {
        hook.status = "unauthenticated";
        const { rerender } = render(<TwoFactorSettings />);
        expect(screen.getByRole("link", { name: "Iniciá sesión nuevamente" })).toBeInTheDocument();

        hook.status = "error";
        rerender(<TwoFactorSettings />);
        expect(screen.getByText("No se pudo consultar el estado de la verificación.")).toBeInTheDocument();
    });

    it("inicia la activación cuando está desactivada", async () => {
        hook.status = "disabled";
        hook.error = "Falla previa";
        hook.success = "La verificación en dos pasos quedó desactivada.";
        const { rerender } = render(<TwoFactorSettings />);
        expect(screen.getByText("Desactivada")).toBeInTheDocument();
        expect(screen.getByText("Falla previa")).toBeInTheDocument();
        expect(screen.getByText(/quedó desactivada/)).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Activar verificación en dos pasos" }));
        expect(hook.startSetup).toHaveBeenCalled();

        hook.busy = true;
        rerender(<TwoFactorSettings />);
        expect(screen.getByRole("button", { name: "Generando..." })).toBeDisabled();
    });

    it("confirma la activación con el código", async () => {
        hook.status = "enrolling";
        hook.enrollment = { qrCode: "data:image/png;base64,x", secret: "ABCDEFGHIJ" };
        hook.confirmEnable.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        render(<TwoFactorSettings />);

        expect(screen.getByAltText("Código QR para Google Authenticator")).toBeInTheDocument();
        expect(screen.getByText("ABCD EFGH IJ")).toBeInTheDocument();

        const input = screen.getByPlaceholderText("000000");
        await userEvent.type(input, "12x3");
        await userEvent.click(screen.getByRole("button", { name: "Confirmar y activar" }));
        expect(screen.getByText("Ingresá los 6 dígitos que muestra la app.")).toBeInTheDocument();

        await userEvent.type(input, "456");
        await userEvent.click(screen.getByRole("button", { name: "Confirmar y activar" }));
        expect(hook.confirmEnable).toHaveBeenCalledWith("123456");
        expect(input).toHaveValue("123456");

        await userEvent.click(screen.getByRole("button", { name: "Confirmar y activar" }));
        expect(input).toHaveValue("");
    });

    it("cancela la activación", async () => {
        hook.status = "enrolling";
        hook.enrollment = { qrCode: "q", secret: "S" };
        hook.busy = true;
        const { rerender } = render(<TwoFactorSettings />);
        expect(screen.getByRole("button", { name: "Verificando..." })).toBeDisabled();

        hook.busy = false;
        rerender(<TwoFactorSettings />);
        await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(hook.cancelSetup).toHaveBeenCalled();
    });

    it("desactiva con contraseña y código", async () => {
        hook.status = "enabled";
        hook.disable.mockResolvedValueOnce(true);
        render(<TwoFactorSettings />);
        expect(screen.getByText("Activada")).toBeInTheDocument();

        const submit = screen.getByRole("button", { name: "Desactivar verificación en dos pasos" });
        await userEvent.click(submit);
        expect(screen.getByText("Ingresá tu contraseña y el código de 6 dígitos.")).toBeInTheDocument();

        const password = screen.getByPlaceholderText("Contraseña");
        const code = screen.getByPlaceholderText("Código de 6 dígitos");
        await userEvent.type(password, "Clave123");
        await userEvent.type(code, "123456");
        await userEvent.click(submit);

        expect(hook.disable).toHaveBeenCalledWith("Clave123", "123456");
        expect(password).toHaveValue("");
        expect(code).toHaveValue("");
    });

    it("conserva los datos si no se pudo desactivar", async () => {
        hook.status = "enabled";
        hook.busy = false;
        hook.disable.mockResolvedValueOnce(false);
        render(<TwoFactorSettings />);
        await userEvent.type(screen.getByPlaceholderText("Contraseña"), "x");
        await userEvent.type(screen.getByPlaceholderText("Código de 6 dígitos"), "123456");
        await userEvent.click(screen.getByRole("button", { name: "Desactivar verificación en dos pasos" }));
        expect(screen.getByPlaceholderText("Contraseña")).toHaveValue("x");
    });

    it("muestra el estado ocupado al desactivar", () => {
        hook.status = "enabled";
        hook.busy = true;
        render(<TwoFactorSettings />);
        expect(screen.getByRole("button", { name: "Desactivando..." })).toBeDisabled();
    });
});
