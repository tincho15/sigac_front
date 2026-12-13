// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, TWO_FACTOR_COOKIE_NAME } from "@/config/authCookie";
import {
    callBackend,
    clearCookie,
    gatewayUnavailable,
    getBackendUrl,
    proxyAuthenticated,
    setSessionCookie,
    setTwoFactorCookie,
} from "@/lib/auth/session";
import { mockFetch, mockResponse } from "../../helpers/fetch";

function makeRequest(url = "http://localhost/api/x", { token, body }: { token?: string; body?: unknown } = {}) {
    const headers = new Headers();
    if (token) headers.set("cookie", `${AUTH_COOKIE_NAME}=${token}`);
    return new NextRequest(url, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
}

describe("session", () => {
    beforeEach(() => {
        vi.stubEnv("BACKEND_URL", "http://backend");
    });

    it("getBackendUrl lanza un error si falta la variable", () => {
        expect(getBackendUrl()).toBe("http://backend");
        vi.stubEnv("BACKEND_URL", "");
        expect(() => getBackendUrl()).toThrow(/BACKEND_URL/);
    });

    it("setea y limpia cookies", () => {
        const response = NextResponse.json({});
        setSessionCookie(response, "abc");
        setTwoFactorCookie(response, "tmp");
        expect(response.cookies.get(AUTH_COOKIE_NAME)?.value).toBe("abc");
        expect(response.cookies.get(TWO_FACTOR_COOKIE_NAME)?.value).toBe("tmp");

        clearCookie(response, AUTH_COOKIE_NAME);
        expect(response.cookies.get(AUTH_COOKIE_NAME)).toMatchObject({ value: "", maxAge: 0 });
    });

    it("callBackend envía token y cuerpo, y tolera respuestas no JSON", async () => {
        const fetchMock = mockFetch(mockResponse({ a: 1 }), mockResponse(null, { status: 500, json: false }));

        expect(await callBackend("/p", { method: "POST", body: { x: 1 }, token: "t" })).toEqual({
            status: 200,
            data: { a: 1 },
        });
        expect(fetchMock.mock.calls[0]).toEqual([
            "http://backend/p",
            {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: "Bearer t" },
                body: JSON.stringify({ x: 1 }),
                cache: "no-store",
            },
        ]);

        expect(await callBackend("/q")).toEqual({ status: 500, data: {} });
        expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: "GET", body: undefined });
        expect(fetchMock.mock.calls[1][1].headers).not.toHaveProperty("Authorization");
    });

    it("gatewayUnavailable responde 502", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const response = gatewayUnavailable(new Error("x"));
        expect(response.status).toBe(502);
        expect(await response.json()).toEqual({ message: "No se pudo conectar con el servidor." });
    });
});

describe("proxyAuthenticated", () => {
    beforeEach(() => {
        vi.stubEnv("BACKEND_URL", "http://backend");
    });

    it("responde 401 sin cookie de sesión", async () => {
        const response = await proxyAuthenticated(makeRequest(), "/x");
        expect(response.status).toBe(401);
    });

    it("reenvía GET con los query params", async () => {
        const fetchMock = mockFetch(mockResponse({ items: [] }));
        const response = await proxyAuthenticated(
            makeRequest("http://localhost/api/x?page=2", { token: "tok" }),
            "/solicitudes"
        );

        expect(fetchMock.mock.calls[0][0]).toBe("http://backend/solicitudes?page=2");
        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({ items: [] });
    });

    it("reenvía POST con el cuerpo y limpia la cookie si el backend responde 401", async () => {
        const fetchMock = mockFetch(mockResponse({ message: "expirada" }, { status: 401 }));
        const response = await proxyAuthenticated(
            makeRequest("http://localhost/api/x", { token: "tok", body: { a: 1 } }),
            "/solicitudes",
            "POST"
        );

        expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST", body: JSON.stringify({ a: 1 }) });
        expect(response.status).toBe(401);
        expect(response.cookies.get(AUTH_COOKIE_NAME)?.value).toBe("");
    });

    it("usa un cuerpo vacío si el POST no trae JSON válido", async () => {
        const fetchMock = mockFetch(mockResponse({}));
        await proxyAuthenticated(
            makeRequest("http://localhost/api/x", { token: "tok", body: "no-json" }),
            "/p",
            "POST"
        );
        expect(fetchMock.mock.calls[0][1].body).toBe("{}");
    });

    it("permite la operación si el rol está habilitado", async () => {
        const fetchMock = mockFetch(
            mockResponse({ user: { rol: { nombre: "Administrador" } } }),
            mockResponse({ ok: true })
        );
        const response = await proxyAuthenticated(makeRequest(undefined, { token: "tok" }), "/x", "GET", {
            allowedRoles: ["Administrador"],
        });

        expect(fetchMock.mock.calls[0][0]).toBe("http://backend/auth/me");
        expect(response.status).toBe(200);
    });

    it("responde 403 si el rol no está habilitado o la consulta falla", async () => {
        mockFetch(mockResponse({ user: { rol: { nombre: "Funcionario" } } }));
        const response = await proxyAuthenticated(makeRequest(undefined, { token: "tok" }), "/x", "GET", {
            allowedRoles: ["Administrador"],
        });
        expect(response.status).toBe(403);

        mockFetch(mockResponse({}, { status: 500 }));
        const response2 = await proxyAuthenticated(makeRequest(undefined, { token: "tok" }), "/x", "GET", {
            allowedRoles: ["Administrador"],
        });
        expect(response2.status).toBe(403);
    });

    it("responde 401 y limpia la cookie si la sesión no es válida al verificar el rol", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        const response = await proxyAuthenticated(makeRequest(undefined, { token: "tok" }), "/x", "GET", {
            allowedRoles: ["Administrador"],
        });
        expect(response.status).toBe(401);
        expect(response.cookies.get(AUTH_COOKIE_NAME)?.value).toBe("");
    });

    it("responde 502 si falla la conexión", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
        const response = await proxyAuthenticated(makeRequest(undefined, { token: "tok" }), "/x");
        expect(response.status).toBe(502);
    });
});
