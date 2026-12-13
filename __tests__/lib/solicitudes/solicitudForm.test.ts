import { describe, expect, it } from "vitest";
import {
    EMPTY_ERRORS,
    REQUIRED,
    emptyExpediente,
    isFormValid,
    optional,
    toNuevoExpediente,
    validateExpediente,
    validateSolicitudForm,
    type ExpedienteFormData,
} from "@/lib/solicitudes/solicitudForm";

const expediente = (overrides: Partial<ExpedienteFormData> = {}): ExpedienteFormData => ({
    ...emptyExpediente(),
    iue: "2-12345/2024",
    id_juzgado: "3",
    ...overrides,
});

describe("emptyExpediente", () => {
    it("genera expedientes vacíos con claves distintas", () => {
        const a = emptyExpediente();
        const b = emptyExpediente();
        expect(a.key).not.toBe(b.key);
        expect(a).toMatchObject({ iue: "", ficha: "", nro_archivo: "", id_juzgado: "", observaciones: "" });
    });
});

describe("optional", () => {
    it("recorta el texto y devuelve undefined si queda vacío", () => {
        expect(optional("  hola ")).toBe("hola");
        expect(optional("   ")).toBeUndefined();
    });
});

describe("validateExpediente", () => {
    it("acepta un expediente válido (ignorando espacios en el IUE)", () => {
        expect(validateExpediente(expediente({ iue: " 2-12345 /2024 " }))).toEqual({});
    });

    it("rechaza un IUE con formato inválido", () => {
        expect(validateExpediente(expediente({ iue: "abc" })).iue).toMatch(/Formato/);
    });

    it("exige al menos un identificador", () => {
        const errors = validateExpediente(expediente({ iue: "" }));
        expect(errors.identificador).toMatch(/al menos uno/);
    });

    it("acepta ficha o número de archivo como identificador", () => {
        expect(validateExpediente(expediente({ iue: "", ficha: "F-1" }))).toEqual({});
        expect(validateExpediente(expediente({ iue: "", nro_archivo: "1/2020" }))).toEqual({});
    });

    it("limita el largo de ficha, número de archivo y observaciones", () => {
        const errors = validateExpediente(
            expediente({ ficha: "x".repeat(51), nro_archivo: "y".repeat(51), observaciones: "z".repeat(2001) })
        );
        expect(errors.ficha).toBe("Hasta 50 caracteres");
        expect(errors.nro_archivo).toBe("Hasta 50 caracteres");
        expect(errors.observaciones).toBe("Hasta 2000 caracteres");
    });

    it("valida el juzgado", () => {
        expect(validateExpediente(expediente({ id_juzgado: " " })).id_juzgado).toBe(REQUIRED);
        expect(validateExpediente(expediente({ id_juzgado: "0" })).id_juzgado).toMatch(/entero positivo/);
        expect(validateExpediente(expediente({ id_juzgado: "1.5" })).id_juzgado).toMatch(/entero positivo/);
    });
});

describe("toNuevoExpediente", () => {
    it("convierte el formulario al formato del backend", () => {
        expect(
            toNuevoExpediente(
                expediente({ iue: " 2-1/2024 ", ficha: " ", nro_archivo: "10/2020", observaciones: " obs " })
            )
        ).toEqual({
            iue: "2-1/2024",
            ficha: undefined,
            nro_archivo: "10/2020",
            id_juzgado: 3,
            observaciones: "obs",
        });
    });
});

describe("validateSolicitudForm", () => {
    it("no devuelve errores para un formulario válido", () => {
        const errors = validateSolicitudForm(
            { id_tipo: 1, origen: "Juzgado", observaciones: "" },
            [expediente()]
        );
        expect(errors).toEqual(EMPTY_ERRORS);
        expect(isFormValid(errors)).toBe(true);
    });

    it("informa los errores de la solicitud y de cada expediente", () => {
        const invalido = expediente({ iue: "", id_juzgado: "" });
        const errors = validateSolicitudForm(
            { id_tipo: "", origen: "  ", observaciones: "x".repeat(2001) },
            [invalido, expediente()]
        );

        expect(errors.solicitud).toEqual({
            id_tipo: "Por favor, seleccione un tipo de solicitud",
            origen: REQUIRED,
            observaciones: "Hasta 2000 caracteres",
        });
        expect(Object.keys(errors.expedientes)).toEqual([String(invalido.key)]);
        expect(isFormValid(errors)).toBe(false);
    });

    it("limita el origen y exige al menos un expediente", () => {
        const errors = validateSolicitudForm({ id_tipo: 2, origen: "o".repeat(51), observaciones: "" }, []);
        expect(errors.solicitud.origen).toBe("Hasta 50 caracteres");
        expect(errors.solicitud.expedientes).toBe("Agregue al menos un expediente");
        expect(isFormValid({ solicitud: {}, expedientes: { 1: { iue: "x" } } })).toBe(false);
    });
});
