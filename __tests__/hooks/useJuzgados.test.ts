import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JUZGADOS } from "../helpers/juzgados";

const logout = vi.hoisted(() => vi.fn());
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const getJuzgados = vi.hoisted(() => vi.fn());
vi.mock("@/services/juzgados/juzgadoService", () => ({ getJuzgados }));

// El catálogo se guarda en variables del módulo: cada test usa una copia nueva. React se
// conserva, porque el hook debe usar la misma instancia que renderHook
let useJuzgados: typeof import("@/hooks/useJuzgados").default;
let SessionExpiredError: typeof import("@/services/solicitudes/solicitudService").SessionExpiredError;

beforeEach(async () => {
    logout.mockReset();
    getJuzgados.mockReset();
    vi.resetModules();
    const react = await vi.importActual<typeof import("react")>("react");
    vi.doMock("react", () => react);
    ({ SessionExpiredError } = await import("@/services/solicitudes/solicitudService"));
    ({ default: useJuzgados } = await import("@/hooks/useJuzgados"));
});

const montar = () => renderHook(() => useJuzgados());

describe("useJuzgados", () => {
    it("pide el catálogo una sola vez y lo comparte", async () => {
        getJuzgados.mockResolvedValue(JUZGADOS);
        const primero = montar();
        const segundo = montar();
        expect(primero.result.current.status).toBe("loading");

        await waitFor(() => expect(primero.result.current.status).toBe("success"));
        expect(primero.result.current.juzgados).toEqual(JUZGADOS);
        expect(segundo.result.current.juzgados).toEqual(JUZGADOS);

        primero.unmount();
        expect(montar().result.current.status).toBe("success");
        expect(getJuzgados).toHaveBeenCalledTimes(1);
    });

    it("informa el error y permite reintentar", async () => {
        getJuzgados.mockRejectedValueOnce(new Error("Falló")).mockResolvedValueOnce(JUZGADOS);
        const { result } = montar();
        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(result.current.error).toBe("Falló");

        act(() => result.current.reintentar());
        await waitFor(() => expect(result.current.status).toBe("success"));
        expect(result.current.error).toBe("");
    });

    it("usa un mensaje genérico si lo que falla no es un Error", async () => {
        getJuzgados.mockRejectedValueOnce("x");
        const { result } = montar();
        await waitFor(() => expect(result.current.error).toBe("No se pudo obtener el listado de juzgados."));
    });

    it("cierra la sesión si venció", async () => {
        getJuzgados.mockRejectedValueOnce(new SessionExpiredError());
        const { result } = montar();
        await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
        expect(result.current.status).toBe("loading");
    });
});
