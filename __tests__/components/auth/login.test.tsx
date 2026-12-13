import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthLoading from "@/components/auth/AuthLoading";
import LoginLayout from "@/components/auth/LoginLayout";
import LoginForm from "@/components/auth/LoginForm";
import TwoFactorLoginStep from "@/components/auth/TwoFactorLoginStep";
import { authState, resetAuth } from "../../helpers/auth";
import { mockFetch, mockResponse } from "../../helpers/fetch";
import { makeUser } from "../../helpers/fixtures";
import { resetNavigation, router } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));

beforeEach(() => {
    resetAuth();
    resetNavigation();
});

async function submitCredentials(email = "ana@x.com", password = "secreta") {
    const user = userEvent.setup();
    if (email) await user.type(screen.getByPlaceholderText("Correo electrónico"), email);
    if (password) await user.type(screen.getByPlaceholderText("Contraseña"), password);
    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    return user;
}

describe("AuthLoading", () => {
    it("muestra el indicador de carga", () => {
        render(<AuthLoading />);
        expect(screen.getByRole("status")).toHaveTextContent("Cargando...");
    });
});

describe("LoginLayout", () => {
    it("muestra la marca y el formulario", () => {
        render(<LoginLayout />);
        expect(screen.getByText("Sistema Integral de Gestión del Archivo Central")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Ingresar" })).toBeInTheDocument();
    });
});

describe("LoginForm", () => {
    it("exige completar los campos", async () => {
        render(<LoginForm />);
        await submitCredentials("", "");
        expect(screen.getByRole("alert")).toHaveTextContent("Por favor, complete todos los campos.");
    });

    it("alterna la visibilidad de la contraseña", async () => {
        const user = userEvent.setup();
        render(<LoginForm />);
        const input = screen.getByPlaceholderText("Contraseña");
        expect(input).toHaveAttribute("type", "password");
        await user.click(screen.getByLabelText("Mostrar contraseña"));
        expect(input).toHaveAttribute("type", "text");
        await user.click(screen.getByLabelText("Ocultar contraseña"));
        expect(input).toHaveAttribute("type", "password");
    });

    it("inicia sesión y redirige", async () => {
        const user = makeUser({ debe_cambiar_password: true });
        const fetchMock = mockFetch(mockResponse({ status: "success", user }));
        render(<LoginForm />);
        await submitCredentials();

        await waitFor(() => expect(authState.login).toHaveBeenCalledWith(user));
        expect(router.push).toHaveBeenCalledWith("/change-password");
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "ana@x.com", password: "secreta" });
    });

    it.each([
        [mockResponse({}, { status: 401 }), "Credenciales inválidas, intente nuevamente."],
        [mockResponse({ message: "Cuenta bloqueada" }, { status: 403 }), "Cuenta bloqueada"],
        [mockResponse(null, { status: 500, json: false }), "No se pudo iniciar sesión. Intentá nuevamente."],
        [mockResponse({ status: "otro" }), "El servidor devolvió una respuesta inesperada."],
    ])("muestra el error correspondiente (%#)", async (response, message) => {
        mockFetch(response);
        render(<LoginForm />);
        await submitCredentials();
        expect(await screen.findByRole("alert")).toHaveTextContent(message);
    });

    it("informa si no se puede conectar", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
        render(<LoginForm />);
        await submitCredentials();
        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo conectar con el servidor.");
    });

    it("pasa al paso de 2FA y vuelve con un mensaje", async () => {
        mockFetch(
            mockResponse({ status: "2fa_required" }),
            mockResponse({ message: "Demasiados intentos" }, { status: 429 })
        );
        render(<LoginForm />);
        const user = await submitCredentials();

        expect(await screen.findByText("Verificación en dos pasos")).toBeInTheDocument();
        await user.type(screen.getByLabelText("Código de verificación"), "123456");
        await user.click(screen.getByRole("button", { name: "Verificar" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos");
        expect(screen.getByRole("button", { name: "Ingresar" })).toBeInTheDocument();
    });

    it("vuelve al formulario sin mensaje y completa el login con el código", async () => {
        const authUser = makeUser();
        mockFetch(
            mockResponse({ status: "2fa_required" }),
            mockResponse({ status: "2fa_required" }),
            mockResponse({ status: "success", user: authUser })
        );
        render(<LoginForm />);
        const user = await submitCredentials();

        await user.click(await screen.findByRole("button", { name: "Volver al inicio de sesión" }));
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();

        await submitCredentials("", "otra");
        await user.type(await screen.findByLabelText("Código de verificación"), "654321");
        await user.click(screen.getByRole("button", { name: "Verificar" }));

        await waitFor(() => expect(authState.login).toHaveBeenCalledWith(authUser));
        expect(router.push).toHaveBeenCalledWith("/solicitudes");
    });
});

describe("TwoFactorLoginStep", () => {
    function renderStep() {
        const onSuccess = vi.fn();
        const onCancel = vi.fn();
        render(<TwoFactorLoginStep onSuccess={onSuccess} onCancel={onCancel} />);
        return { onSuccess, onCancel, user: userEvent.setup() };
    }

    it("exige 6 dígitos y descarta lo que no son números", async () => {
        const { user } = renderStep();
        const input = screen.getByLabelText("Código de verificación");
        await user.type(input, "12a3");
        expect(input).toHaveValue("123");
        await user.click(screen.getByRole("button", { name: "Verificar" }));
        expect(screen.getByRole("alert")).toHaveTextContent("6 dígitos");
    });

    it("muestra el error del backend y limpia el código", async () => {
        mockFetch(
            mockResponse({ message: "Código incorrecto" }, { status: 400 }),
            mockResponse(null, { status: 500, json: false }),
            mockResponse({}, { status: 429 })
        );
        const { user, onCancel } = renderStep();
        const input = screen.getByLabelText("Código de verificación");

        await user.type(input, "123456");
        await user.click(screen.getByRole("button", { name: "Verificar" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Código incorrecto");
        expect(input).toHaveValue("");

        await user.type(input, "123456");
        await user.click(screen.getByRole("button", { name: "Verificar" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo verificar el código");

        await user.type(input, "123456");
        await user.click(screen.getByRole("button", { name: "Verificar" }));
        await waitFor(() =>
            expect(onCancel).toHaveBeenCalledWith("Demasiados intentos fallidos. Iniciá sesión nuevamente.")
        );
    });

    it("informa si no se puede conectar", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
        const { user } = renderStep();
        await user.type(screen.getByLabelText("Código de verificación"), "123456");
        await user.click(screen.getByRole("button", { name: "Verificar" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo conectar con el servidor.");
    });
});
