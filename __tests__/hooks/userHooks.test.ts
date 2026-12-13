import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import useUserForm from "@/hooks/useUserForm";
import useUsers from "@/hooks/useUsers";
import { mockFetch, mockResponse } from "../helpers/fetch";

describe("useUserForm", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("valida los campos obligatorios y el formato del correo", async () => {
        const { result } = renderHook(() => useUserForm());

        let ok = true;
        await act(async () => {
            ok = await result.current.handleSubmit();
        });
        expect(ok).toBe(false);
        expect(result.current.errors).toEqual({
            nombre: "Por favor, complete este campo",
            email: "Por favor, complete este campo",
            id_rol: "Por favor, seleccione un rol",
        });

        act(() => result.current.handleChange("email", "no-es-correo"));
        expect(result.current.errors.email).toBe("");
        act(() => {
            result.current.validateForm();
        });
        expect(result.current.errors.email).toBe("Formato de correo electrónico no válido");
    });

    it("registra el usuario y guarda la contraseña temporal", async () => {
        const fetchMock = mockFetch(mockResponse({ password: "Temp123" }, { status: 201 }));
        const { result } = renderHook(() => useUserForm());

        act(() => {
            result.current.handleChange("nombre", " Ana ");
            result.current.handleChange("email", "ana@x.com");
            result.current.handleChange("id_rol", 2);
        });

        let ok = false;
        await act(async () => {
            ok = await result.current.handleSubmit();
        });

        expect(ok).toBe(true);
        expect(result.current.temporaryPassword).toBe("Temp123");
        expect(result.current.isSubmitting).toBe(false);
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
            email: "ana@x.com",
            nombre: "Ana",
            id_rol: 2,
        });
    });

    it("muestra el error del backend", async () => {
        mockFetch(
            mockResponse({ message: "Email duplicado" }, { status: 409 }),
            mockResponse({ error: "Prohibido" }, { status: 403 }),
            mockResponse({}, { status: 500 })
        );
        const { result } = renderHook(() => useUserForm());
        act(() => {
            result.current.handleChange("nombre", "Ana");
            result.current.handleChange("email", "ana@x.com");
            result.current.handleChange("id_rol", 1);
        });

        for (const expected of ["Email duplicado", "Prohibido", "No se pudo registrar el usuario."]) {
            await act(async () => {
                await result.current.handleSubmit();
            });
            expect(result.current.submitError).toBe(expected);
        }
    });

    it("usa un mensaje genérico si el error no es una instancia de Error", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue("x"));
        const { result } = renderHook(() => useUserForm());
        act(() => {
            result.current.handleChange("nombre", "Ana");
            result.current.handleChange("email", "ana@x.com");
            result.current.handleChange("id_rol", 1);
        });
        await act(async () => {
            await result.current.handleSubmit();
        });
        expect(result.current.submitError).toBe("Ocurrió un error al registrar el usuario.");
    });

    it("copia la contraseña y vuelve a ocultar el aviso", async () => {
        vi.useFakeTimers();
        const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("x"));
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        const { result } = renderHook(() => useUserForm());

        await act(() => result.current.handleCopyPassword());
        expect(result.current.passwordCopied).toBe(true);

        act(() => vi.advanceTimersByTime(2000));
        expect(result.current.passwordCopied).toBe(false);

        await act(() => result.current.handleCopyPassword());
        expect(result.current.passwordCopied).toBe(false);
    });
});

describe("useUsers", () => {
    const users = [{ id_usuario: 1, nombre: "Ana", email: "a@x.com", activo: true, rol: "Funcionario" }];

    it("carga el listado", async () => {
        mockFetch(mockResponse(users));
        const { result } = renderHook(() => useUsers());
        expect(result.current.isLoading).toBe(true);
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.users).toEqual(users);
        expect(result.current.loadError).toBe("");
    });

    it("informa el error de carga y permite reintentar", async () => {
        mockFetch(
            mockResponse({ errors: ["a", "b"] }, { status: 500 }),
            mockResponse(users)
        );
        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.loadError).toBe("a. b"));

        await act(() => result.current.fetchUsers());
        expect(result.current.users).toEqual(users);
        expect(result.current.loadError).toBe("");
    });

    it("usa un mensaje genérico si la falla no es un Error", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue("x"));
        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.loadError).toBe("No se pudo obtener el listado de usuarios."));
    });

    it("actualiza un usuario y recarga el listado", async () => {
        const fetchMock = mockFetch(mockResponse(users), mockResponse({}), mockResponse(users), mockResponse({}), mockResponse(users));
        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(() => result.current.updateUser(1, { nombre: "Ana B" }));
        expect(fetchMock.mock.calls[1]).toEqual([
            "/api/users/1",
            {
                method: "PATCH",
                body: JSON.stringify({ nombre: "Ana B" }),
                headers: { "Content-Type": "application/json" },
                cache: "no-store",
            },
        ]);

        await act(() => result.current.setUserActive(1, false));
        expect(fetchMock.mock.calls[3][1].body).toBe(JSON.stringify({ activo: false }));
    });

    it("propaga los errores al actualizar", async () => {
        mockFetch(mockResponse(users), mockResponse({ message: "No existe" }, { status: 404 }), mockResponse({ error: "Prohibido" }, { status: 403 }), mockResponse(null, { status: 500, json: false }));
        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await expect(result.current.updateUser(1, {})).rejects.toThrow("No existe");
        await expect(result.current.updateUser(1, {})).rejects.toThrow("Prohibido");
        await expect(result.current.updateUser(1, {})).rejects.toThrow("No se pudo actualizar el usuario.");
    });

    it("reinicia la contraseña", async () => {
        mockFetch(mockResponse(users), mockResponse({ email: "a@x.com", password: "Nueva1" }));
        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(await result.current.resetPassword("a@x.com")).toBe("Nueva1");
    });

    it("ignora la carga si se desmontó", async () => {
        let resolve!: (value: Response) => void;
        vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(new Promise((r) => (resolve = r))));
        const { result, unmount } = renderHook(() => useUsers());
        unmount();
        await act(async () => resolve(mockResponse(users)));
        expect(result.current.users).toEqual([]);
    });
});
