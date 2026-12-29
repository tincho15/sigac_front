import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desdeExtraccion } from "@/lib/solicitudes/extraccion";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { makeExtraccionSolicitud } from "../helpers/fixtures";

const logout = vi.fn();
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

const service = vi.hoisted(() => ({ createSolicitud: vi.fn() }));
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...service,
}));

const { default: useNuevaSolicitudForm } = await import("@/hooks/useNuevaSolicitudForm");

beforeEach(() => {
    logout.mockReset();
    service.createSolicitud.mockReset();
});

function fillValid(result: { current: ReturnType<typeof useNuevaSolicitudForm> }) {
    const key = result.current.expedientes[0].key;
    act(() => {
        result.current.handleChange("id_tipo", 1);
        result.current.handleChange("origen", " Juzgado ");
        result.current.handleChange("observaciones", " ");
        result.current.handleExpedienteChange(key, "iue", "2-1/2024");
        result.current.handleExpedienteChange(key, "id_juzgado", "4");
    });
    return key;
}

describe("useNuevaSolicitudForm", () => {
    it("empieza con un expediente desplegado", () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        expect(result.current.expedientes).toHaveLength(1);
        expect(result.current.expandedKey).toBe(result.current.expedientes[0].key);
    });

    it("agrega, despliega y quita expedientes", () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        const first = result.current.expedientes[0].key;

        act(() => result.current.addExpediente());
        const second = result.current.expedientes[1].key;
        expect(result.current.expandedKey).toBe(second);

        act(() => result.current.toggleExpediente(first, true));
        expect(result.current.expandedKey).toBe(first);
        act(() => result.current.toggleExpediente(first, false));
        expect(result.current.expandedKey).toBeNull();

        act(() => result.current.toggleExpediente(second, true));
        act(() => result.current.removeExpediente(first));
        expect(result.current.expandedKey).toBe(second);
        act(() => result.current.removeExpediente(second));
        expect(result.current.expedientes).toHaveLength(0);
        expect(result.current.expandedKey).toBeNull();
    });

    it("no supera el máximo de expedientes", () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        for (let i = 0; i < 100; i++) {
            act(() => result.current.addExpediente());
        }
        expect(result.current.expedientes).toHaveLength(100);
    });

    it("valida, despliega el primer expediente con errores y limpia errores al editar", async () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        const first = result.current.expedientes[0].key;
        act(() => result.current.addExpediente());

        let ok = true;
        await act(async () => {
            ok = await result.current.handleSubmit();
        });
        expect(ok).toBe(false);
        expect(result.current.expandedKey).toBe(first);
        expect(result.current.errors.solicitud.origen).toBeDefined();
        expect(result.current.errors.expedientes[first].identificador).toBeDefined();

        act(() => result.current.handleChange("origen", "x"));
        expect(result.current.errors.solicitud.origen).toBeUndefined();

        act(() => result.current.handleExpedienteChange(first, "iue", "x"));
        expect(result.current.errors.expedientes[first]).toMatchObject({ iue: undefined, identificador: undefined });

        act(() => result.current.removeExpediente(first));
        expect(result.current.errors.expedientes[first]).toBeUndefined();

        // Sin expedientes: error en la solicitud que se limpia al agregar
        act(() => result.current.removeExpediente(result.current.expedientes[0].key));
        await act(async () => {
            await result.current.handleSubmit();
        });
        expect(result.current.errors.solicitud.expedientes).toBeDefined();
        act(() => result.current.addExpediente());
        expect(result.current.errors.solicitud.expedientes).toBeUndefined();
    });

    it("cambiar un expediente sin errores no toca los errores", () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        const errorsBefore = result.current.errors;
        act(() => result.current.handleExpedienteChange(result.current.expedientes[0].key, "ficha", "F"));
        expect(result.current.errors).toBe(errorsBefore);
    });

    it("registra la solicitud", async () => {
        service.createSolicitud.mockResolvedValueOnce({ id_solicitud: 1 });
        const { result } = renderHook(() => useNuevaSolicitudForm());
        fillValid(result);

        let ok = false;
        await act(async () => {
            ok = await result.current.handleSubmit();
        });

        expect(ok).toBe(true);
        expect(result.current.isSubmitting).toBe(true);
        expect(service.createSolicitud).toHaveBeenCalledWith({
            id_tipo: 1,
            origen: "Juzgado",
            observaciones: undefined,
            expedientes: [
                { iue: "2-1/2024", ficha: undefined, nro_archivo: undefined, id_juzgado: 4, observaciones: undefined },
            ],
        });

        // Un segundo envío mientras se guarda se ignora
        let again = true;
        await act(async () => {
            again = await result.current.handleSubmit();
        });
        expect(again).toBe(false);
        expect(service.createSolicitud).toHaveBeenCalledTimes(1);
    });

    it("muestra el error del backend y permite limpiarlo", async () => {
        service.createSolicitud.mockRejectedValueOnce(new Error("Datos inválidos")).mockRejectedValueOnce("x");
        const { result } = renderHook(() => useNuevaSolicitudForm());
        fillValid(result);

        await act(async () => {
            await result.current.handleSubmit();
        });
        expect(result.current.submitError).toBe("Datos inválidos");
        expect(result.current.isSubmitting).toBe(false);

        act(() => result.current.clearSubmitError());
        expect(result.current.submitError).toBe("");

        await act(async () => {
            await result.current.handleSubmit();
        });
        expect(result.current.submitError).toBe("Ocurrió un error al registrar la solicitud.");
    });

    it("cierra la sesión si venció", async () => {
        service.createSolicitud.mockRejectedValueOnce(new SessionExpiredError());
        const { result } = renderHook(() => useNuevaSolicitudForm());
        fillValid(result);
        await act(async () => {
            await result.current.handleSubmit();
        });
        expect(logout).toHaveBeenCalled();
        expect(result.current.submitError).toBe("");
    });

    it("descarta el error si se salió de la página mientras se guardaba", async () => {
        let reject!: (e: unknown) => void;
        service.createSolicitud.mockReturnValueOnce(new Promise((_, r) => (reject = r)));
        const { result, unmount } = renderHook(() => useNuevaSolicitudForm());
        fillValid(result);

        let promise!: Promise<boolean>;
        act(() => {
            promise = result.current.handleSubmit();
        });
        unmount();
        reject(new Error("x"));
        expect(await promise).toBe(false);
    });
});

describe("useNuevaSolicitudForm con un documento", () => {
    it("carga lo leído y lo envía con el documento", async () => {
        service.createSolicitud.mockResolvedValueOnce({ id_solicitud: 1 });
        const extraccion = makeExtraccionSolicitud();
        const { result } = renderHook(() => useNuevaSolicitudForm());
        expect(result.current.estaVacio()).toBe(true);

        act(() => result.current.cargarExtraccion(desdeExtraccion(extraccion)));
        expect(result.current.estaVacio()).toBe(false);
        expect(result.current.formData).toEqual({ id_tipo: 2, origen: "Juzgado Civil", observaciones: "Urgente" });
        expect(result.current.expedientes).toHaveLength(2);
        expect(result.current.expandedKey).toBe(result.current.expedientes[0].key);

        await act(async () => {
            await result.current.handleSubmit();
        });
        expect(service.createSolicitud).toHaveBeenCalledWith({
            id_tipo: 2,
            origen: "Juzgado Civil",
            observaciones: "Urgente",
            expedientes: [
                { id_expediente: 8, observaciones: "Caja 3" },
                { iue: "2-1/2020", ficha: undefined, nro_archivo: undefined, id_juzgado: 4, observaciones: undefined },
            ],
            documento: extraccion.documento,
        });
    });

    it("deja de usar el id del registrado si se corrigen sus datos", () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        act(() => result.current.cargarExtraccion(desdeExtraccion(makeExtraccionSolicitud())));
        const key = result.current.expedientes[0].key;

        act(() => result.current.handleExpedienteChange(key, "observaciones", "Otra caja"));
        expect(result.current.expedientes[0].id_registrado).toBe(8);

        act(() => result.current.handleExpedienteChange(key, "ficha", "F-9"));
        expect(result.current.expedientes[0].id_registrado).toBeUndefined();
        expect(result.current.expedientes[0].ficha).toBe("F-9");
    });

    it("sin expedientes leídos no despliega ninguno", () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        act(() =>
            result.current.cargarExtraccion({
                ...desdeExtraccion(makeExtraccionSolicitud()),
                expedientes: [],
            })
        );
        expect(result.current.expandedKey).toBeNull();
    });
});

describe("useNuevaSolicitudForm: revisión de lo leído", () => {
    const sinJuzgado = () =>
        desdeExtraccion(
            makeExtraccionSolicitud({
                juzgados: [
                    {
                        texto: "Jdo Florida",
                        id_juzgado: null,
                        cantidad_expedientes: 2,
                        sugeridos: [],
                    },
                ],
                expedientes: makeExtraccionSolicitud().expedientes.map((e) => ({
                    ...e,
                    id_expediente: null,
                    juzgado: "Jdo Florida",
                    id_juzgado: null,
                })),
                borrador: { id_tipo: 2, origen: "Florida", expedientes: [{ iue: "2-55/2019" }, { iue: "2-1/2020" }] },
            })
        );

    it("elige el juzgado de una vez para todos sus expedientes", async () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        act(() => result.current.cargarExtraccion(sinJuzgado()));
        expect(result.current.juzgadosPorElegir).toEqual([
            { texto: "Jdo Florida", sugeridos: [], cantidad: 2 },
        ]);

        // Con el error de juzgado obligatorio a la vista
        await act(async () => {
            await result.current.handleSubmit();
        });
        const [primero, segundo] = result.current.expedientes;
        expect(result.current.errors.expedientes[primero.key].id_juzgado).toBeDefined();

        act(() => result.current.elegirJuzgado("Jdo Florida", 6));

        expect(result.current.expedientes.map((e) => e.id_juzgado)).toEqual(["6", "6"]);
        expect(result.current.errors.expedientes[primero.key].id_juzgado).toBeUndefined();
        expect(result.current.errors.expedientes[segundo.key].id_juzgado).toBeUndefined();
        expect(result.current.juzgadosPorElegir).toEqual([]);
    });

    it("no toca los errores de los expedientes a los que no aplica", async () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        act(() => result.current.cargarExtraccion(sinJuzgado()));
        act(() => result.current.addExpediente());
        await act(async () => {
            await result.current.handleSubmit();
        });
        const manual = result.current.expedientes[2].key;

        act(() => result.current.elegirJuzgado("Jdo Florida", 6));

        expect(result.current.errors.expedientes[manual].id_juzgado).toBeDefined();
    });

    it("quita la marca de lectura dudosa al confirmar o corregir el dato", () => {
        const { result } = renderHook(() => useNuevaSolicitudForm());
        act(() => result.current.cargarExtraccion(desdeExtraccion(makeExtraccionSolicitud())));
        const key = result.current.expedientes[1].key;
        expect(result.current.expedientes[1].lectura?.dudosos).toEqual({ iue: 0.6 });

        act(() => result.current.confirmarLectura(key, "iue"));
        expect(result.current.expedientes[1].lectura?.dudosos).toEqual({});
        expect(result.current.expedientes[1].iue).toBe("2-1/2020");

        act(() =>
            result.current.cargarExtraccion(desdeExtraccion(makeExtraccionSolicitud()))
        );
        const otraKey = result.current.expedientes[1].key;
        act(() => result.current.handleExpedienteChange(otraKey, "iue", "2-10/2020"));
        expect(result.current.expedientes[1].lectura?.dudosos).toEqual({});
    });
});
