import { vi } from "vitest";

type MockResponseInit = {
    status?: number;
    // Si es false, response.json() rechaza (cuerpo que no es JSON)
    json?: boolean;
};

// Respuesta mínima compatible con lo que usa el código (ok, status, json)
export function mockResponse(body: unknown, { status = 200, json = true }: MockResponseInit = {}) {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: json ? () => Promise.resolve(body) : () => Promise.reject(new SyntaxError("Unexpected token")),
    } as unknown as Response;
}

// Reemplaza fetch global por un mock que responde en orden lo recibido
export function mockFetch(...responses: Response[]) {
    const fetchMock = vi.fn();
    for (const response of responses) {
        fetchMock.mockResolvedValueOnce(response);
    }
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

// fetch que responde según la URL pedida
export function mockFetchByUrl(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(String(url), init)));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}
