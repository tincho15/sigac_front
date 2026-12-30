import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const proxyToBackend = vi.hoisted(() => vi.fn());
vi.mock("@/lib/backendProxy", () => ({ proxyToBackend }));

const { PATCH } = await import("@/app/api/expedientes/[id]/route");

const patch = (id: string, body: string) =>
    PATCH(new Request("http://localhost/", { method: "PATCH", body }) as NextRequest, {
        params: Promise.resolve({ id }),
    });

beforeEach(() => proxyToBackend.mockReset());

describe("PATCH /api/expedientes/[id]", () => {
    it("reenvía los cambios al backend", async () => {
        await patch("7", '{"ficha":null}');
        expect(proxyToBackend).toHaveBeenCalledWith("/expedientes/7", {
            method: "PATCH",
            body: { ficha: null },
        });
    });

    it.each([
        ["un id inválido", "../users", "{}"],
        ["un cuerpo que no es JSON", "7", "no"],
    ])("rechaza %s sin llamar al backend", async (_, id, body) => {
        expect((await patch(id, body)).status).toBe(400);
        expect(proxyToBackend).not.toHaveBeenCalled();
    });
});
