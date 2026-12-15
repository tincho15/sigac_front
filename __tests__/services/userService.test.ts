import { describe, expect, it } from "vitest";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import {
    changePassword,
    getFuncionarios,
    getFuncionariosAsignables,
    getMetricasUsuario,
    getNombresFuncionarios,
} from "@/services/users/userService";
import { mockFetch, mockResponse } from "../helpers/fetch";

const users = [
    { id_usuario: 1, nombre: "Zoe", email: "z@x.com", activo: true, rol: "Funcionario" },
    { id_usuario: 2, nombre: "Admin", email: "a@x.com", activo: true, rol: "Administrador" },
    { id_usuario: 3, nombre: "Ana", email: "an@x.com", activo: false, rol: "Funcionario" },
];

describe("getFuncionarios", () => {
    it("devuelve solo funcionarios ordenados por nombre", async () => {
        mockFetch(mockResponse(users));
        expect(await getFuncionarios()).toEqual([
            { id_usuario: 3, nombre: "Ana", email: "an@x.com", activo: false },
            { id_usuario: 1, nombre: "Zoe", email: "z@x.com", activo: true },
        ]);
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(getFuncionarios()).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza el mensaje del backend o uno genérico", async () => {
        mockFetch(mockResponse({ status: "error", errors: ["a", "b"] }, { status: 400 }));
        await expect(getFuncionarios()).rejects.toThrow("a. b");

        mockFetch(mockResponse({ status: "error", message: "Prohibido" }, { status: 403 }));
        await expect(getFuncionarios()).rejects.toThrow("Prohibido");

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expect(getFuncionarios()).rejects.toThrow("No se pudo obtener el listado de funcionarios.");

        mockFetch(mockResponse([], { status: 500 }));
        await expect(getFuncionarios()).rejects.toThrow("No se pudo obtener el listado de funcionarios.");
    });
});

describe("getFuncionariosAsignables", () => {
    it("devuelve solo los activos sin el campo activo", async () => {
        mockFetch(mockResponse(users));
        expect(await getFuncionariosAsignables()).toEqual([{ id_usuario: 1, nombre: "Zoe", email: "z@x.com" }]);
    });
});

describe("getNombresFuncionarios", () => {
    it("devuelve los nombres sin repetir", async () => {
        const fetchMock = mockFetch(mockResponse([{ nombre: "Ana" }, { nombre: "Zoe" }, { nombre: "Ana" }]));
        expect(await getNombresFuncionarios()).toEqual(["Ana", "Zoe"]);
        expect(fetchMock).toHaveBeenCalledWith("/api/users/funcionarios", { cache: "no-store" });
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(getNombresFuncionarios()).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza un error si la respuesta no es un listado", async () => {
        mockFetch(mockResponse([], { status: 500 }));
        await expect(getNombresFuncionarios()).rejects.toThrow("No se pudo obtener el listado de funcionarios.");

        mockFetch(mockResponse(null, { json: false }));
        await expect(getNombresFuncionarios()).rejects.toThrow("No se pudo obtener el listado de funcionarios.");
    });
});

describe("getMetricasUsuario", () => {
    const metricas = {
        status: "success",
        id_usuario: 1,
        fecha_desde: null,
        fecha_hasta: null,
        total: 0,
        solicitudes: [],
    };

    it("consulta sin filtros y con filtros", async () => {
        const fetchMock = mockFetch(mockResponse(metricas), mockResponse(metricas));

        expect(await getMetricasUsuario(1)).toEqual(metricas);
        expect(fetchMock.mock.calls[0][0]).toBe("/api/users/1/metricas");

        await getMetricasUsuario(1, { fecha_desde: "2026-01-01", fecha_hasta: "2026-01-31" });
        expect(fetchMock.mock.calls[1][0]).toBe(
            "/api/users/1/metricas?fecha_desde=2026-01-01&fecha_hasta=2026-01-31"
        );
    });

    it("lanza SessionExpiredError con 401", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        await expect(getMetricasUsuario(1)).rejects.toBeInstanceOf(SessionExpiredError);
    });

    it("lanza el mensaje del backend o uno genérico", async () => {
        mockFetch(mockResponse({ status: "error", errors: ["Fecha inválida"] }, { status: 400 }));
        await expect(getMetricasUsuario(1)).rejects.toThrow("Fecha inválida");

        mockFetch(mockResponse({ status: "error", message: "No existe" }, { status: 404 }));
        await expect(getMetricasUsuario(1)).rejects.toThrow("No existe");

        mockFetch(mockResponse({ ...metricas, solicitudes: "x" }));
        await expect(getMetricasUsuario(1)).rejects.toThrow("No se pudieron obtener las métricas del funcionario.");

        mockFetch(mockResponse(null, { json: false }));
        await expect(getMetricasUsuario(1)).rejects.toThrow("No se pudieron obtener las métricas del funcionario.");
    });
});

describe("changePassword", () => {
    it("envía los datos y resuelve si el backend confirma", async () => {
        const fetchMock = mockFetch(mockResponse({ status: "success" }));
        await changePassword({ currentPassword: "a", newPassword: "b" });
        expect(fetchMock.mock.calls[0][1]).toMatchObject({
            method: "POST",
            body: JSON.stringify({ currentPassword: "a", newPassword: "b" }),
        });
    });

    it("lanza el mensaje del backend o uno genérico", async () => {
        mockFetch(mockResponse({ status: "error", errors: ["Muy corta"] }, { status: 400 }));
        await expect(changePassword({ newPassword: "b" })).rejects.toThrow("Muy corta");

        mockFetch(mockResponse({ status: "error", message: "Incorrecta" }, { status: 400 }));
        await expect(changePassword({ newPassword: "b" })).rejects.toThrow("Incorrecta");

        mockFetch(mockResponse(null, { status: 500, json: false }));
        await expect(changePassword({ newPassword: "b" })).rejects.toThrow("No se pudo cambiar la contraseña.");
    });
});
