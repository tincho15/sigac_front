// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_COOKIE_NAME } from "@/config/authCookie";
import { mockFetch, mockResponse } from "../helpers/fetch";

const cookieGet = vi.fn();

vi.mock("next/headers", () => ({
    cookies: async () => ({ get: cookieGet }),
}));

const { proxyArchivoDelBackend, proxyToBackend } = await import("@/lib/backendProxy");

describe("proxyToBackend", () => {
    beforeEach(() => {
        cookieGet.mockReset();
        vi.stubEnv("BACKEND_URL", "http://backend");
    });

    it("responde 401 si no hay sesión", async () => {
        cookieGet.mockReturnValue(undefined);
        const response = await proxyToBackend("/x", { method: "GET" });

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ status: "error", message: "No hay una sesión activa." });
    });

    it("reenvía la solicitud con el token y el cuerpo", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        const fetchMock = mockFetch(mockResponse({ ok: 1 }, { status: 201 }));

        const response = await proxyToBackend("/solicitudes/1", { method: "PATCH", body: { a: 1 } });

        expect(fetchMock).toHaveBeenCalledWith("http://backend/solicitudes/1", {
            method: "PATCH",
            headers: { Authorization: "Bearer tok", "Content-Type": "application/json" },
            body: JSON.stringify({ a: 1 }),
            cache: "no-store",
        });
        expect(response.status).toBe(201);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({ ok: 1 });
    });

    it("reenvía un FormData sin convertirlo ni fijar el Content-Type", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        const fetchMock = mockFetch(mockResponse({}));
        const body = new FormData();
        body.append("archivo", new File(["x"], "a.pdf"));

        await proxyToBackend("/x", { method: "POST", body });

        const init = fetchMock.mock.calls[0][1];
        expect(init.body).toBe(body);
        expect(init.headers).toEqual({ Authorization: "Bearer tok" });
    });

    it("no envía cuerpo ni Content-Type sin body", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        const fetchMock = mockFetch(mockResponse({}));

        await proxyToBackend("/x", { method: "GET" });

        expect(fetchMock.mock.calls[0][1]).toMatchObject({
            headers: { Authorization: "Bearer tok" },
            body: undefined,
        });
    });

    it("informa una respuesta no JSON y borra la cookie si el backend responde 401", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        mockFetch(mockResponse(null, { status: 401, json: false }));

        const response = await proxyToBackend("/x", { method: "GET" });

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({
            status: "error",
            message: "El servidor devolvió una respuesta inesperada.",
        });
        expect(response.headers.get("set-cookie")).toContain(`${AUTH_COOKIE_NAME}=`);
    });

    it("responde 502 si falta BACKEND_URL o falla la conexión", async () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        cookieGet.mockReturnValue({ value: "tok" });
        vi.stubEnv("BACKEND_URL", "");

        const response = await proxyToBackend("/x", { method: "GET" });
        expect(response.status).toBe(502);

        vi.stubEnv("BACKEND_URL", "http://backend");
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
        const response2 = await proxyToBackend("/x", { method: "GET" });
        expect(response2.status).toBe(502);
        expect(await response2.json()).toEqual({
            status: "error",
            message: "No se pudo conectar con el servidor.",
        });
        expect(consoleError).toHaveBeenCalled();
    });
});

describe("proxyArchivoDelBackend", () => {
    beforeEach(() => {
        cookieGet.mockReset();
        vi.stubEnv("BACKEND_URL", "http://backend");
    });

    it("responde 401 si no hay sesión", async () => {
        cookieGet.mockReturnValue(undefined);
        const response = await proxyArchivoDelBackend("/x");

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ status: "error", message: "No hay una sesión activa." });
    });

    it("reenvía el archivo con su tipo y su nombre", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        const fetchMock = vi.fn().mockResolvedValue(
            new Response("\uFEFFIUE\r\n", {
                status: 200,
                headers: {
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'attachment; filename="transferencia-4.csv"',
                    "X-Otro": "no se reenvía",
                },
            })
        );
        vi.stubGlobal("fetch", fetchMock);

        const response = await proxyArchivoDelBackend("/transferencias/4/exportacion");

        expect(fetchMock).toHaveBeenCalledWith("http://backend/transferencias/4/exportacion", {
            method: "GET",
            headers: { Authorization: "Bearer tok" },
            cache: "no-store",
        });
        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
        expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="transferencia-4.csv"');
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(response.headers.get("X-Otro")).toBeNull();
        // Los bytes llegan tal cual, con el BOM
        expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from("\uFEFFIUE\r\n", "utf8"));
    });

    it("reenvía un archivo sin encabezados de tipo ni nombre", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2]))));

        const response = await proxyArchivoDelBackend("/x");

        expect(response.headers.get("Content-Disposition")).toBeNull();
        expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2]));
    });

    it("reenvía el error del backend en JSON", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        const error = { status: "error", message: "La transferencia indicada no existe" };
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(new Response(JSON.stringify(error), { status: 404 }))
        );

        const response = await proxyArchivoDelBackend("/x");

        expect(response.status).toBe(404);
        expect(await response.json()).toEqual(error);
        expect(response.headers.get("set-cookie")).toBeNull();
    });

    it("informa un error que no es JSON y borra la cookie si el backend responde 401", async () => {
        cookieGet.mockReturnValue({ value: "tok" });
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("x", { status: 401 })));

        const response = await proxyArchivoDelBackend("/x");

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({
            status: "error",
            message: "El servidor devolvió una respuesta inesperada.",
        });
        expect(response.headers.get("set-cookie")).toContain(`${AUTH_COOKIE_NAME}=`);
    });

    it("responde 502 si falta BACKEND_URL o falla la conexión", async () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        cookieGet.mockReturnValue({ value: "tok" });
        vi.stubEnv("BACKEND_URL", "");

        expect((await proxyArchivoDelBackend("/x")).status).toBe(502);

        vi.stubEnv("BACKEND_URL", "http://backend");
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
        const response = await proxyArchivoDelBackend("/x");
        expect(response.status).toBe(502);
        expect(await response.json()).toEqual({
            status: "error",
            message: "No se pudo conectar con el servidor.",
        });
        expect(consoleError).toHaveBeenCalled();
    });
});
