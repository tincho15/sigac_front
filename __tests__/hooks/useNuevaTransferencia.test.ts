import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useNuevaTransferencia from "@/hooks/useNuevaTransferencia";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { TransferenciaServiceError } from "@/services/transferencias/transferenciaService";
import { makeExtraccion } from "../helpers/fixtures";
import { JUZGADOS } from "../helpers/juzgados";

const logout = vi.hoisted(() => vi.fn());
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const service = vi.hoisted(() => ({ extraerTransferencia: vi.fn(), createTransferencia: vi.fn() }));
vi.mock("@/services/transferencias/transferenciaService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...service,
}));

const archivo = new File(["x"], "Relacionado.ODS");
const creada = {
    id_transferencia: 3,
    fecha: "2024-05-10",
    usuario_receptor: "Ana Pérez",
    juzgado: JUZGADOS[0],
    expedientes: [{ id_expediente: 1 }],
};

// El archivo no indica un juzgado reconocido, pero hay uno parecido
function sinJuzgado() {
    const extraccion = makeExtraccion({ juzgados_sugeridos: [JUZGADOS[0]] });
    delete extraccion.borrador.id_juzgado;
    return extraccion;
}

beforeEach(() => {
    logout.mockReset();
    service.extraerTransferencia.mockReset();
    service.createTransferencia.mockReset();
});

async function cargar(extraccion = makeExtraccion()) {
    service.extraerTransferencia.mockResolvedValueOnce(extraccion);
    const utils = renderHook(() => useNuevaTransferencia());
    await act(async () => utils.result.current.cargarArchivo(archivo));
    return utils;
}

// true si el navegador pediría confirmación al cerrar la pestaña
function avisaAlSalir() {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
}

describe("cargarArchivo", () => {
    it("rechaza los archivos inválidos sin enviarlos", () => {
        const { result } = renderHook(() => useNuevaTransferencia());

        act(() => result.current.cargarArchivo(new File(["x"], "a.docx")));
        expect(result.current.errores).toEqual(["El archivo debe ser un PDF o una planilla ODS."]);

        act(() => result.current.cargarArchivo(new File([], "a.pdf")));
        expect(result.current.errores).toEqual(["El archivo está vacío."]);

        const grande = new File(["x"], "a.pdf");
        Object.defineProperty(grande, "size", { value: 10 * 1024 * 1024 + 1 });
        act(() => result.current.cargarArchivo(grande));
        expect(result.current.errores).toEqual(["El archivo supera el tamaño máximo de 10 MB."]);

        act(() => result.current.limpiarErrores());
        expect(result.current.errores).toEqual([]);
        expect(service.extraerTransferencia).not.toHaveBeenCalled();
    });

    it("carga lo leído para revisarlo", async () => {
        const { result } = await cargar(
            makeExtraccion({ advertencias: ["fecha: ilegible", "expedientes[0].iue: dudoso"] })
        );
        expect(result.current.archivo).toBe(archivo);
        expect(result.current.datos).toEqual({
            id_juzgado: 4,
            usuario_receptor: "Ana Pérez",
            fecha: "2024-05-10",
            observaciones: "Caja 1",
        });
        expect(result.current.juzgados).toEqual([{ id_juzgado: 4, numero: "", nombre: "Juzgado Civil" }]);
        expect(result.current.filas).toHaveLength(2);
        expect(result.current.advertencias).toEqual(["Fecha: ilegible"]);
        expect(result.current.faltantes).toEqual([]);
        expect(avisaAlSalir()).toBe(true);
    });

    it("deja vacío lo que no se pudo leer y sugiere juzgados", async () => {
        const { result } = await cargar(
            makeExtraccion({
                borrador: { fecha: "10 de mayo", expedientes: [] },
                juzgados_sugeridos: [JUZGADOS[0]],
            })
        );
        expect(result.current.datos).toEqual({
            id_juzgado: null,
            usuario_receptor: "",
            fecha: "",
            observaciones: "",
        });
        expect(result.current.juzgados).toEqual([JUZGADOS[0]]);
    });

    it("muestra los errores del backend y los inesperados", async () => {
        const { result } = renderHook(() => useNuevaTransferencia());
        service.extraerTransferencia
            .mockRejectedValueOnce(new TransferenciaServiceError(["No se pudo leer"]))
            .mockRejectedValueOnce(new Error("x"));

        await act(async () => result.current.cargarArchivo(archivo));
        expect(result.current.errores).toEqual(["No se pudo leer"]);
        await act(async () => result.current.cargarArchivo(archivo));
        expect(result.current.errores).toEqual(["Ocurrió un error inesperado, vuelva a intentarlo."]);
        expect(result.current.tarea).toBeNull();
    });

    it("cierra la sesión si venció", async () => {
        const { result } = renderHook(() => useNuevaTransferencia());
        service.extraerTransferencia.mockRejectedValueOnce(new SessionExpiredError());
        await act(async () => result.current.cargarArchivo(archivo));
        expect(logout).toHaveBeenCalled();
        expect(result.current.errores).toEqual([]);
    });

    it("no lee dos archivos a la vez", async () => {
        const { result } = renderHook(() => useNuevaTransferencia());
        let resolver!: (valor: unknown) => void;
        service.extraerTransferencia.mockReturnValueOnce(new Promise((resolve) => (resolver = resolve)));

        act(() => {
            result.current.cargarArchivo(archivo);
            result.current.cargarArchivo(archivo);
        });
        expect(result.current.tarea).toBe("leyendo");
        expect(service.extraerTransferencia).toHaveBeenCalledTimes(1);

        await act(async () => resolver(makeExtraccion()));
        expect(result.current.tarea).toBeNull();
    });
});

describe("elegirJuzgado", () => {
    it("no hace nada sin un archivo", async () => {
        const { result } = renderHook(() => useNuevaTransferencia());
        expect(await result.current.elegirJuzgado(JUZGADOS[0])).toBe(false);
        expect(service.extraerTransferencia).not.toHaveBeenCalled();
    });

    it("comprueba el juzgado y conserva las correcciones", async () => {
        const { result } = await cargar(sinJuzgado());
        const { key } = result.current.filas[0];
        act(() => result.current.cambiarFila(key, "iue", "2-9/2020"));

        service.extraerTransferencia.mockResolvedValueOnce(
            makeExtraccion({ expedientes: [{ id_expediente: 1 }, { id_expediente: 2 }] })
        );
        await act(async () => expect(await result.current.elegirJuzgado(JUZGADOS[1])).toBe(true));

        expect(service.extraerTransferencia).toHaveBeenLastCalledWith(archivo, 5);
        expect(result.current.datos.id_juzgado).toBe(5);
        expect(result.current.juzgados).toEqual([JUZGADOS[0], JUZGADOS[1]]);
        expect(result.current.filas[0]).toMatchObject({ iue: "2-9/2020", id_expediente: null });
        expect(result.current.filas[1].id_expediente).toBe(2);

        // Elegir uno que ya está en la lista no lo repite
        service.extraerTransferencia.mockResolvedValueOnce(makeExtraccion());
        await act(async () => void (await result.current.elegirJuzgado(JUZGADOS[0])));
        expect(result.current.juzgados).toHaveLength(2);
    });

    it("quita el elegido sin consultar al backend", async () => {
        const { result } = await cargar();
        await act(async () => expect(await result.current.elegirJuzgado(null)).toBe(true));
        expect(result.current.datos.id_juzgado).toBeNull();
        expect(service.extraerTransferencia).toHaveBeenCalledTimes(1);
    });

    it("si falla, muestra el error en el campo y no queda elegido el anterior", async () => {
        const { result } = await cargar();
        service.extraerTransferencia.mockRejectedValueOnce(new TransferenciaServiceError(["juzgado no existe"]));
        await act(async () => expect(await result.current.elegirJuzgado(JUZGADOS[1])).toBe(false));
        expect(result.current.datos.id_juzgado).toBeNull();
        expect(result.current.erroresDatos.id_juzgado).toBe("Juzgado no existe");
        expect(result.current.errores).toEqual([]);
    });
});

describe("confirmar", () => {
    it("no envía si faltan datos y resume lo que falta", async () => {
        const { result } = await cargar(sinJuzgado());
        act(() => {
            result.current.cambiarDato("usuario_receptor", "");
            result.current.agregarFila();
        });
        expect(result.current.faltantes).toEqual([]);

        await act(async () => expect(await result.current.confirmar()).toBe(false));
        expect(service.createTransferencia).not.toHaveBeenCalled();
        expect(result.current.erroresDatos).toHaveProperty("id_juzgado");
        expect(result.current.erroresDatos).toHaveProperty("usuario_receptor");
        expect(result.current.faltantes).toHaveLength(3);
        expect(result.current.faltantes).toContain("Expedientes con datos por corregir: 1");
    });

    it("registra la transferencia corregida", async () => {
        const { result } = await cargar();
        act(() => {
            result.current.quitarFila(result.current.filas[1].key);
            result.current.cambiarDato("observaciones", "");
        });
        service.createTransferencia.mockResolvedValueOnce(creada);
        await act(async () => expect(await result.current.confirmar()).toBe(true));

        expect(service.createTransferencia).toHaveBeenCalledWith({
            id_juzgado: 4,
            usuario_receptor: "Ana Pérez",
            fecha: "2024-05-10",
            observaciones: undefined,
            expedientes: [
                { iue: "2-1/2020", ficha: undefined, nro_archivo: undefined, observaciones: undefined },
            ],
        });
        expect(result.current.creada).toEqual(creada);
        // Ya no hay nada que perder
        expect(avisaAlSalir()).toBe(false);
    });

    it("marca las filas rechazadas por el backend", async () => {
        const { result } = await cargar();
        service.createTransferencia.mockRejectedValueOnce(
            new TransferenciaServiceError(["expedientes[1] ya está registrado en otro juzgado"])
        );
        await act(async () => expect(await result.current.confirmar()).toBe(false));
        expect(result.current.filas[1].erroresServidor).toEqual(["Ya está registrado en otro juzgado"]);
        expect(result.current.errores[0]).toMatch(/Corrija los expedientes marcados/);
        expect(result.current.creada).toBeNull();
    });

    it("muestra los errores generales del backend", async () => {
        const { result } = await cargar();
        service.createTransferencia.mockRejectedValueOnce(new TransferenciaServiceError(["fecha: futura"]));
        await act(async () => void (await result.current.confirmar()));
        expect(result.current.errores).toEqual(["Fecha: futura"]);
    });

    it("si venció la sesión descarta la revisión y la cierra", async () => {
        const { result } = await cargar();
        service.createTransferencia.mockRejectedValueOnce(new SessionExpiredError());
        await act(async () => void (await result.current.confirmar()));
        expect(logout).toHaveBeenCalled();
        expect(result.current.extraccion).toBeNull();
    });
});

describe("reiniciar", () => {
    it("vuelve al primer paso", async () => {
        const { result } = await cargar();
        act(() => result.current.reiniciar());
        expect(result.current.archivo).toBeNull();
        expect(result.current.extraccion).toBeNull();
        expect(result.current.filas).toEqual([]);
        expect(avisaAlSalir()).toBe(false);
    });
});
