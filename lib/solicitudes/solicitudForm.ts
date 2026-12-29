import { IUE_PATTERN, SOLICITUD_LIMITS } from "@/config/solicitudes";
import type { NuevoExpediente } from "@/services/solicitudes/solicitudService";

// Lógica del formulario de solicitudes, compartida por el alta (CU-06) y la edición (CU-11)

export type ExpedienteFormData = {
    // Identificador local de la fila (no se envía al backend)
    key: number;
    // Solo en la edición: expediente ya registrado y vinculado a la solicitud
    id_expediente?: number;
    // Solo en la edición: ubicación física, que no se modifica desde el formulario
    ubicacion?: string | null;
    // Solo en el alta desde un documento: expediente ya registrado que se reconoció.
    // Se envía por su id mientras no se cambien sus identificadores
    id_registrado?: number;
    // Solo en el alta desde un documento: lo que informó la lectura de este expediente
    lectura?: LecturaExpediente;
    iue: string;
    ficha: string;
    nro_archivo: string;
    // ID del juzgado elegido, o vacío si no se eligió
    id_juzgado: string;
    observaciones: string;
};

export type CampoIdentificador = "iue" | "ficha" | "nro_archivo";

export type LecturaExpediente = {
    // Juzgado tal como figura en el documento: los que no se identificaron se eligen una
    // sola vez para todos sus expedientes
    juzgado: string | null;
    // Identificadores leídos con baja confianza (0 a 1) que el usuario todavía no revisó
    dudosos: Partial<Record<CampoIdentificador, number>>;
};

export type ExpedienteField =
    | "iue"
    | "ficha"
    | "nro_archivo"
    | "id_juzgado"
    | "observaciones";

export type SolicitudFormData = {
    id_tipo: number | "";
    origen: string;
    observaciones: string;
};

export type SolicitudField = keyof SolicitudFormData;

export type ExpedienteErrors = Partial<Record<ExpedienteField | "identificador", string>>;

export type FormErrors = {
    solicitud: Partial<Record<SolicitudField | "expedientes", string>>;
    expedientes: Record<number, ExpedienteErrors>;
};

export const REQUIRED = "Por favor, complete este campo";

export const EMPTY_ERRORS: FormErrors = { solicitud: {}, expedientes: {} };

export const EMPTY_FORM: SolicitudFormData = {
    id_tipo: "",
    origen: "",
    observaciones: "",
};

let nextKey = 1;

export function emptyExpediente(): ExpedienteFormData {
    return {
        key: nextKey++,
        iue: "",
        ficha: "",
        nro_archivo: "",
        id_juzgado: "",
        observaciones: "",
    };
}

// Devuelve el texto sin espacios en los extremos, o undefined si queda vacío
export function optional(value: string) {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
}

export function validateExpediente(expediente: ExpedienteFormData): ExpedienteErrors {
    const errors: ExpedienteErrors = {};
    const { EXPEDIENTE_CAMPO_MAX_LENGTH, OBSERVACIONES_MAX_LENGTH } = SOLICITUD_LIMITS;

    const iue = expediente.iue.replace(/\s+/g, "");
    if (iue && !IUE_PATTERN.test(iue)) {
        errors.iue = "Formato sede-numero/año (p. ej. 2-12345/2024)";
    }

    for (const field of ["ficha", "nro_archivo"] as const) {
        if (expediente[field].trim().length > EXPEDIENTE_CAMPO_MAX_LENGTH) {
            errors[field] = `Hasta ${EXPEDIENTE_CAMPO_MAX_LENGTH} caracteres`;
        }
    }

    if (
        !iue &&
        !expediente.ficha.trim() &&
        !expediente.nro_archivo.trim()
    ) {
        errors.identificador =
            "Indique al menos uno de: IUE, ficha o número de archivo";
    }

    if (!expediente.id_juzgado) {
        errors.id_juzgado = REQUIRED;
    }

    if (expediente.observaciones.trim().length > OBSERVACIONES_MAX_LENGTH) {
        errors.observaciones = `Hasta ${OBSERVACIONES_MAX_LENGTH} caracteres`;
    }

    return errors;
}

export function toNuevoExpediente(expediente: ExpedienteFormData): NuevoExpediente {
    return {
        iue: optional(expediente.iue.replace(/\s+/g, "")),
        ficha: optional(expediente.ficha),
        nro_archivo: optional(expediente.nro_archivo),
        id_juzgado: Number(expediente.id_juzgado),
        observaciones: optional(expediente.observaciones),
    };
}

// Valida los datos generales y todos los expedientes del formulario
export function validateSolicitudForm(
    formData: SolicitudFormData,
    expedientes: ExpedienteFormData[]
): FormErrors {
    const { ORIGEN_MAX_LENGTH, OBSERVACIONES_MAX_LENGTH } = SOLICITUD_LIMITS;
    const solicitudErrors: FormErrors["solicitud"] = {};
    const expedienteErrors: FormErrors["expedientes"] = {};

    if (formData.id_tipo === "") {
        solicitudErrors.id_tipo = "Por favor, seleccione un tipo de solicitud";
    }

    const origen = formData.origen.trim();
    if (!origen) {
        solicitudErrors.origen = REQUIRED;
    } else if (origen.length > ORIGEN_MAX_LENGTH) {
        solicitudErrors.origen = `Hasta ${ORIGEN_MAX_LENGTH} caracteres`;
    }

    if (formData.observaciones.trim().length > OBSERVACIONES_MAX_LENGTH) {
        solicitudErrors.observaciones = `Hasta ${OBSERVACIONES_MAX_LENGTH} caracteres`;
    }

    if (expedientes.length === 0) {
        solicitudErrors.expedientes = "Agregue al menos un expediente";
    }

    for (const expediente of expedientes) {
        const itemErrors = validateExpediente(expediente);
        if (Object.keys(itemErrors).length > 0) {
            expedienteErrors[expediente.key] = itemErrors;
        }
    }

    return { solicitud: solicitudErrors, expedientes: expedienteErrors };
}

// true si el formulario no tiene errores
export function isFormValid(errors: FormErrors) {
    return (
        Object.keys(errors.solicitud).length === 0 &&
        Object.keys(errors.expedientes).length === 0
    );
}
