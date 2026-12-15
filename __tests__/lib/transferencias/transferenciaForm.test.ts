import { afterEach, describe, expect, it, vi } from "vitest";
import {
    actualizarFilas,
    agruparMensajes,
    aplicarErroresConfirmacion,
    corregirFila,
    describirGeneral,
    describirMensaje,
    EMPTY_DATOS,
    emptyFila,
    hoy,
    toFilas,
    toNuevaTransferencia,
    validarDatos,
    validarFilas,
    type DatosTransferencia,
    type FilaExpediente,
} from "@/lib/transferencias/transferenciaForm";
import { REQUIRED } from "@/lib/solicitudes/solicitudForm";
import { makeExtraccion } from "../../helpers/fixtures";

const fila = (overrides: Partial<FilaExpediente> = {}): FilaExpediente => ({ ...emptyFila(), ...overrides });

const datos = (overrides: Partial<DatosTransferencia> = {}): DatosTransferencia => ({
    ...EMPTY_DATOS,
    id_juzgado: 4,
    usuario_receptor: "Ana",
    ...overrides,
});

afterEach(() => {
    vi.useRealTimers();
});

describe("mensajes del backend", () => {
    it("separa los mensajes generales de los de cada expediente", () => {
        const { generales, porIndice } = agruparMensajes([
            "fecha: inválida",
            "expedientes[0].iue: formato inválido",
            "expedientes[0] repite expedientes[2]",
        ]);
        expect(generales).toEqual(["fecha: inválida"]);
        expect(porIndice.get(0)).toEqual([
            { campo: "iue", texto: "formato inválido" },
            { campo: undefined, texto: "repite el expediente 3" },
        ]);
    });

    it("describe los mensajes con el nombre visible del campo", () => {
        expect(describirMensaje({ campo: "nro_archivo", texto: "muy largo" })).toBe("Nº de archivo: muy largo");
        expect(describirMensaje({ campo: "otro", texto: "mal" })).toBe("otro: mal");
        expect(describirMensaje({ texto: "ya está" })).toBe("Ya está");
        expect(describirGeneral("usuario_receptor: requerido")).toBe("Receptor: requerido");
        expect(describirGeneral("Error general")).toBe("Error general");
    });
});

describe("toFilas", () => {
    it("convierte lo leído y marca lo que informó el backend", () => {
        const [primera, segunda] = toFilas(
            makeExtraccion({
                expedientes: [{ id_expediente: 8 }],
                errores: [
                    "expedientes[0].iue: formato inválido",
                    "expedientes[0] ya está registrado con otra ficha",
                ],
                advertencias: ["expedientes[1].ficha: ilegible"],
            })
        );

        expect(primera).toMatchObject({
            iue: "2-1/2020",
            ficha: "",
            id_expediente: 8,
            // Los errores de formato se recalculan en el formulario
            erroresServidor: ["Ya está registrado con otra ficha"],
            avisos: [],
            original: { iue: "2-1/2020", posicion: 0 },
        });
        expect(segunda).toMatchObject({
            ficha: "F-2",
            nro_archivo: "20/2021",
            id_expediente: null,
            avisos: ["Ficha: ilegible"],
        });
        expect(primera.key).not.toBe(segunda.key);
    });
});

describe("actualizarFilas", () => {
    it("actualiza el estado solo de las filas sin corregir", () => {
        const [primera, segunda] = toFilas(makeExtraccion());
        const corregida = corregirFila(segunda, "ficha", "F-3");
        const agregada = fila({ iue: "2-9/2020" });

        const resultado = actualizarFilas(
            [agregada, primera, corregida],
            makeExtraccion({ expedientes: [{ id_expediente: 8 }, { id_expediente: 9 }] })
        );
        expect(resultado.map(({ id_expediente }) => id_expediente)).toEqual([null, 8, null]);
        expect(resultado[2].ficha).toBe("F-3");
    });
});

describe("aplicarErroresConfirmacion", () => {
    it("reparte los errores entre las filas y los generales", () => {
        const { filas, generales } = aplicarErroresConfirmacion(
            [fila(), fila({ erroresServidor: ["viejo"] })],
            ["expedientes[0].iue: inválido", "juzgado no existe"]
        );
        expect(filas[0].erroresServidor).toEqual(["IUE: inválido"]);
        expect(filas[1].erroresServidor).toEqual([]);
        expect(generales).toEqual(["Juzgado no existe"]);
    });
});

describe("corregirFila", () => {
    const original = fila({ iue: "2-1/2020", id_expediente: 8, erroresServidor: ["e"], avisos: ["a"] });

    it("descarta lo informado por el backend al cambiar un identificador", () => {
        expect(corregirFila(original, "iue", "2-2/2020")).toMatchObject({
            iue: "2-2/2020",
            id_expediente: null,
            erroresServidor: [],
            avisos: [],
        });
    });

    it("lo conserva al cambiar las observaciones", () => {
        expect(corregirFila(original, "observaciones", "obs")).toEqual({ ...original, observaciones: "obs" });
    });
});

describe("validarFilas", () => {
    const errorDe = (overrides: Partial<FilaExpediente>) => {
        const unica = fila(overrides);
        return validarFilas([unica]).get(unica.key);
    };

    it("acepta filas válidas", () => {
        expect(validarFilas([fila({ iue: " 2-1 / 2020" }), fila({ ficha: "F" })]).size).toBe(0);
    });

    it("rechaza un IUE con formato o año inválido", () => {
        expect(errorDe({ iue: "abc" })?.iue).toMatch(/Formato/);
        expect(errorDe({ iue: "2-1/1800" })?.iue).toMatch(/Formato/);
        expect(errorDe({ iue: `2-1/${new Date().getFullYear() + 1}` })?.iue).toMatch(/Formato/);
    });

    it("limita el largo de los campos", () => {
        expect(
            errorDe({ ficha: "x".repeat(51), nro_archivo: "x".repeat(51), observaciones: "x".repeat(2001) })
        ).toEqual({
            ficha: "Hasta 50 caracteres",
            nro_archivo: "Hasta 50 caracteres",
            observaciones: "Hasta 2000 caracteres",
        });
    });

    it("exige al menos un identificador", () => {
        expect(errorDe({ observaciones: "obs" })?.general).toMatch(/al menos uno/);
    });

    it("detecta los repetidos, aunque el IUE esté escrito distinto", () => {
        const filas = [
            fila({ iue: "2-1/2020" }),
            fila({ iue: "02-001/2020" }),
            fila({ ficha: "F", nro_archivo: "1" }),
            fila({ ficha: " F ", nro_archivo: "1" }),
        ];
        const errores = validarFilas(filas);
        expect([...errores.keys()]).toEqual([filas[1].key, filas[3].key]);
        expect(errores.get(filas[1].key)?.general).toMatch(/Repite el expediente 1:/);
        expect(errores.get(filas[3].key)?.general).toMatch(/Repite el expediente 3:/);
    });
});

describe("hoy", () => {
    it("usa la hora de Uruguay", () => {
        vi.useFakeTimers({ now: new Date("2026-03-02T01:00:00Z") });
        expect(hoy()).toBe("2026-03-01");
    });
});

describe("validarDatos", () => {
    it("acepta datos válidos", () => {
        expect(validarDatos(datos({ fecha: hoy() }), 1)).toEqual({});
    });

    it("informa los datos que faltan", () => {
        const errores = validarDatos(EMPTY_DATOS, 0);
        expect(errores.id_juzgado).toMatch(/Seleccione el juzgado/);
        expect(errores.usuario_receptor).toBe(REQUIRED);
        expect(errores.expedientes).toMatch(/al menos un expediente/);
    });

    it("limita el largo y rechaza fechas futuras", () => {
        expect(
            validarDatos(
                datos({ usuario_receptor: "x".repeat(151), observaciones: "x".repeat(2001), fecha: "9999-01-01" }),
                1
            )
        ).toEqual({
            usuario_receptor: "Hasta 150 caracteres",
            observaciones: "Hasta 2000 caracteres",
            fecha: "La fecha no puede ser futura",
        });
    });
});

describe("toNuevaTransferencia", () => {
    it("recorta los datos y omite los vacíos", () => {
        expect(
            toNuevaTransferencia({ ...datos({ usuario_receptor: " Ana " }), id_juzgado: 4 }, [
                fila({ iue: " 2-1/2020 ", ficha: " " }),
            ])
        ).toEqual({
            id_juzgado: 4,
            usuario_receptor: "Ana",
            fecha: undefined,
            observaciones: undefined,
            expedientes: [
                { iue: "2-1/2020", ficha: undefined, nro_archivo: undefined, observaciones: undefined },
            ],
        });
    });
});
