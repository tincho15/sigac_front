import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";

const logout = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const exportarTransferencia = vi.hoisted(() => vi.fn());
vi.mock("@/services/transferencias/transferenciaService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    exportarTransferencia,
}));

const descargarArchivo = vi.hoisted(() => vi.fn());
vi.mock("@/lib/descargas", () => ({ descargarArchivo }));

const { default: useExportarTransferencia } = await import("@/hooks/useExportarTransferencia");

const archivo = { nombre: "transferencia-4.csv", contenido: new Blob(["IUE"]) };

beforeEach(() => {
    logout.mockReset();
    exportarTransferencia.mockReset();
    descargarArchivo.mockReset();
});

describe("useExportarTransferencia", () => {
    it("descarga el archivo y marca cuál se está exportando", async () => {
        let resolver!: (valor: typeof archivo) => void;
        exportarTransferencia.mockReturnValueOnce(new Promise((r) => (resolver = r)));
        const { result } = renderHook(() => useExportarTransferencia());

        let promesa!: Promise<void>;
        act(() => {
            promesa = result.current.exportar(4);
        });
        expect(result.current.exportando).toBe(4);

        // Mientras exporta, otra exportación se ignora
        await act(() => result.current.exportar(5));
        expect(exportarTransferencia).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolver(archivo);
            await promesa;
        });
        expect(exportarTransferencia).toHaveBeenCalledWith(4);
        expect(descargarArchivo).toHaveBeenCalledWith(archivo);
        expect(result.current.exportando).toBeNull();
        expect(result.current.error).toBe("");
    });

    it("muestra el error y permite cerrarlo", async () => {
        exportarTransferencia
            .mockRejectedValueOnce(new Error("La transferencia indicada no existe"))
            .mockRejectedValueOnce("x");
        const { result } = renderHook(() => useExportarTransferencia());

        await act(() => result.current.exportar(4));
        expect(result.current.error).toBe("La transferencia indicada no existe");
        expect(result.current.exportando).toBeNull();
        expect(descargarArchivo).not.toHaveBeenCalled();

        act(() => result.current.cerrarError());
        expect(result.current.error).toBe("");

        await act(() => result.current.exportar(4));
        expect(result.current.error).toBe("Error al exportar archivo, intente nuevamente");
    });

    it("cierra la sesión si venció", async () => {
        exportarTransferencia.mockRejectedValueOnce(new SessionExpiredError());
        const { result } = renderHook(() => useExportarTransferencia());

        await act(() => result.current.exportar(4));

        expect(logout).toHaveBeenCalled();
        expect(result.current.error).toBe("");
        expect(result.current.exportando).toBeNull();
    });
});
