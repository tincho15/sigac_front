import { describe, expect, it } from "vitest";
import { logout } from "@/services/auth/authService";
import { mockFetch, mockResponse } from "../helpers/fetch";

describe("logout", () => {
    it("resuelve si el backend confirma el cierre de sesión", async () => {
        const fetchMock = mockFetch(mockResponse({ status: "success" }));
        await expect(logout()).resolves.toBeUndefined();
        expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", { method: "POST", cache: "no-store" });
    });

    it("lanza el mensaje del backend si falla", async () => {
        mockFetch(mockResponse({ status: "error", message: "Sesión inexistente" }, { status: 400 }));
        await expect(logout()).rejects.toThrow("Sesión inexistente");
    });

    it("lanza un mensaje genérico si la respuesta no es JSON", async () => {
        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expect(logout()).rejects.toThrow("No se pudo cerrar la sesión.");
    });
});
