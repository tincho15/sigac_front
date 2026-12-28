import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import type { ExtraccionSolicitud } from "@/types/solicitud";
import { makeExtraccionSolicitud } from "../helpers/fixtures";

const logout = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const extraerSolicitud = vi.hoisted(() => vi.fn());
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    extraerSolicitud,
}));

const { default: useExtraccionSolicitud } = await import("@/hooks/useExtraccionSolicitud");

const foto = new File(["x"], "hoja.jpg", { type: "image/jpeg" });
const pdf = new File(["x"], "oficio.pdf", { type: "application/pdf" });

const onAplicar = vi.fn();
let vacio = true;

beforeEach(() => {
    logout.mockReset();
    extraerSolicitud.mockReset();
    onAplicar.mockReset();
    vacio = true;
});

function render() {
    return renderHook(() => useExtraccionSolicitud({ estaVacio: () => vacio, onAplicar }));
}

// Lectura que termina cuando el test lo decide
function lecturaPendiente() {
    let resolver!: (extraccion: ExtraccionSolicitud) => void;
    let signal!: AbortSignal;
    extraerSolicitud.mockImplementationOnce((_archivos: File[], s: AbortSignal) => {
        signal = s;
        return new Promise((resolve) => (resolver = resolve));
    });
    return { resolver: (e = makeExtraccionSolicitud()) => resolver(e), signal: () => signal };
}

describe("useExtraccionSolicitud", () => {
    it("completa el formulario vacío y muestra qué revisar", async () => {
        extraerSolicitud.mockResolvedValueOnce(makeExtraccionSolicitud());
        const { result } = render();

        await act(() => result.current.leer([foto]));

        expect(extraerSolicitud).toHaveBeenCalledWith([foto], expect.any(AbortSignal));
        expect(onAplicar).toHaveBeenCalledWith(
            expect.objectContaining({ formData: { id_tipo: 2, origen: "Juzgado Civil", observaciones: "Urgente" } })
        );
        expect(result.current.leyendo).toBe(false);
        expect(result.current.pendiente).toBe(false);
        expect(result.current.avisos?.advertencias).toHaveLength(2);

        act(() => result.current.cerrarAvisos());
        expect(result.current.avisos).toBeNull();
    });

    it("pregunta antes de reemplazar datos ingresados", async () => {
        vacio = false;
        extraerSolicitud.mockResolvedValue(makeExtraccionSolicitud());
        const { result } = render();

        await act(() => result.current.leer([pdf]));
        expect(result.current.pendiente).toBe(true);
        expect(onAplicar).not.toHaveBeenCalled();

        act(() => result.current.descartar());
        expect(result.current.pendiente).toBe(false);
        expect(onAplicar).not.toHaveBeenCalled();
        expect(result.current.avisos).toBeNull();

        await act(() => result.current.leer([pdf]));
        act(() => result.current.confirmar());
        expect(onAplicar).toHaveBeenCalledTimes(1);
        expect(result.current.pendiente).toBe(false);
        expect(result.current.avisos).not.toBeNull();

        // Sin nada pendiente, confirmar no hace nada
        act(() => result.current.confirmar());
        expect(onAplicar).toHaveBeenCalledTimes(1);
    });

    it("se puede cancelar y descarta la respuesta", async () => {
        const lectura = lecturaPendiente();
        const { result } = render();

        let promesa!: Promise<void>;
        act(() => {
            promesa = result.current.leer([foto]);
        });
        expect(result.current.leyendo).toBe(true);

        // No empieza otra lectura mientras hay una en curso
        await act(() => result.current.leer([foto]));
        expect(extraerSolicitud).toHaveBeenCalledTimes(1);

        act(() => result.current.cancelar());
        expect(result.current.leyendo).toBe(false);
        expect(lectura.signal().aborted).toBe(true);

        await act(async () => {
            lectura.resolver();
            await promesa;
        });
        expect(onAplicar).not.toHaveBeenCalled();
        expect(result.current.pendiente).toBe(false);
    });

    it("ignora el error de una lectura cancelada", async () => {
        extraerSolicitud.mockImplementationOnce(
            (_archivos: File[], signal: AbortSignal) =>
                new Promise((_, reject) =>
                    signal.addEventListener("abort", () => reject(new DOMException("Cancelada", "AbortError")))
                )
        );
        const { result } = render();

        let promesa!: Promise<void>;
        act(() => {
            promesa = result.current.leer([foto]);
        });
        await act(async () => {
            result.current.cancelar();
            await promesa;
        });
        expect(result.current.error).toBe("");
    });

    it("valida los archivos antes de enviarlos", async () => {
        const { result } = render();

        await act(() => result.current.leer([]));
        await act(() => result.current.leer([pdf, pdf]));
        expect(extraerSolicitud).not.toHaveBeenCalled();
        expect(result.current.error).toBe("Solo se pueden cargar varios archivos si todos son fotos");

        act(() => result.current.cerrarError());
        expect(result.current.error).toBe("");
    });

    it("muestra los errores de la lectura", async () => {
        extraerSolicitud.mockRejectedValueOnce(new Error("Los archivos deben ser un PDF, un ODT o fotos JPG o PNG"));
        extraerSolicitud.mockRejectedValueOnce("x");
        const { result } = render();

        await act(() => result.current.leer([pdf]));
        expect(result.current.error).toBe("Los archivos deben ser un PDF, un ODT o fotos JPG o PNG");
        expect(result.current.leyendo).toBe(false);

        await act(() => result.current.leer([pdf]));
        expect(result.current.error).toBe("No se pudo leer el documento. Por favor, intente nuevamente.");
        expect(logout).not.toHaveBeenCalled();
    });

    it("cierra la sesión si venció", async () => {
        extraerSolicitud.mockRejectedValueOnce(new SessionExpiredError());
        const { result } = render();
        await act(() => result.current.leer([pdf]));
        expect(logout).toHaveBeenCalled();
        expect(result.current.error).toBe("");
    });

    it("cancela la lectura al salir de la página", async () => {
        const lectura = lecturaPendiente();
        const { result, unmount } = render();

        let promesa!: Promise<void>;
        act(() => {
            promesa = result.current.leer([foto]);
        });
        unmount();
        expect(lectura.signal().aborted).toBe(true);

        lectura.resolver();
        await promesa;
        expect(onAplicar).not.toHaveBeenCalled();
    });
});
