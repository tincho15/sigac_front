import { IUE_PATTERN } from "@/config/solicitudes";
import { TRANSFERENCIA_LIMITS } from "@/config/transferencias";
import { optional, REQUIRED } from "@/lib/solicitudes/solicitudForm";
import type {
    ExpedienteTransferencia,
    ExtraccionTransferencia,
    NuevaTransferencia,
} from "@/types/transferencia";

// Lógica de la revisión de una transferencia (CU-15). Las validaciones son las mismas
// que hace el gateway al confirmar, para que el usuario vea los problemas mientras corrige.

const IUE_ANIO_MINIMO = 1900;

export type CampoExpediente = "iue" | "ficha" | "nro_archivo" | "observaciones";

export type FilaExpediente = Record<CampoExpediente, string> & {
    // Identificador local de la fila (no se envía al backend)
    key: number;
    // Lo leído del archivo y su posición en él; null si la fila la agregó el usuario
    original: (Record<CampoExpediente, string> & { posicion: number }) | null;
    // Lo que informó el backend sobre la fila. Deja de valer al corregirla, y no impide
    // confirmar: puede resolverse cambiando otra fila, y el backend vuelve a comprobarlo
    id_expediente: number | null;
    erroresServidor: string[];
    avisos: string[];
};

export type ErroresFila = Partial<Record<CampoExpediente | "general", string>>;

export type DatosTransferencia = {
    id_juzgado: number | null;
    usuario_receptor: string;
    fecha: string;
    observaciones: string;
};

export type ErroresDatos = Partial<Record<keyof DatosTransferencia | "expedientes", string>>;

export const EMPTY_DATOS: DatosTransferencia = {
    id_juzgado: null,
    usuario_receptor: "",
    fecha: "",
    observaciones: "",
};

// Fila de la que el backend no informó nada
const SIN_ESTADO = { id_expediente: null, erroresServidor: [], avisos: [] };

let nextKey = 1;

export function emptyFila(): FilaExpediente {
    return {
        key: nextKey++,
        iue: "",
        ficha: "",
        nro_archivo: "",
        observaciones: "",
        original: null,
        ...SIN_ESTADO,
    };
}

// ---------------------------------------------------------------------------
// Mensajes del backend
// ---------------------------------------------------------------------------

const MENSAJE_DE_EXPEDIENTE = /^expedientes\[(\d+)\](?:\.(\w+))?:?\s*(.*)$/;

const NOMBRES_DE_CAMPO: Record<string, string> = {
    iue: "IUE",
    ficha: "Ficha",
    nro_archivo: "Nº de archivo",
    observaciones: "Observaciones",
    id_juzgado: "Juzgado",
};

// Separa los mensajes de cada expediente (por posición) de los generales
export function agruparMensajes(mensajes: string[]) {
    const generales: string[] = [];
    const porIndice = new Map<number, { campo?: string; texto: string }[]>();

    for (const mensaje of mensajes) {
        const match = MENSAJE_DE_EXPEDIENTE.exec(mensaje);
        if (!match) {
            generales.push(mensaje);
            continue;
        }

        const [, indice, campo, texto] = match;
        // Puede nombrar a otro expediente por su posición: se muestra su número de fila
        const item = {
            campo,
            texto: texto.replace(/expedientes\[(\d+)\]/g, (_, n) => `el expediente ${Number(n) + 1}`),
        };
        porIndice.set(Number(indice), [...(porIndice.get(Number(indice)) ?? []), item]);
    }

    return { generales, porIndice };
}

export function describirMensaje({ campo, texto }: { campo?: string; texto: string }) {
    // Los conflictos enumeran al final los campos que no coinciden ("... en: ficha, nro_archivo")
    const legible = texto.replace(/(?<= en: )[\w, ]+$/, (campos) =>
        campos
            .split(", ")
            .map((nombre) => NOMBRES_DE_CAMPO[nombre] ?? nombre)
            .join(", ")
    );

    return campo
        ? `${NOMBRES_DE_CAMPO[campo] ?? campo}: ${legible}`
        : legible.charAt(0).toUpperCase() + legible.slice(1);
}

const NOMBRES_GENERALES: Record<string, string> = {
    fecha: "Fecha",
    usuario_receptor: "Receptor",
    juzgado: "Juzgado",
    id_juzgado: "Juzgado",
    observaciones: "Observaciones",
};

export const describirGeneral = (mensaje: string) =>
    mensaje.replace(/^(\w+)(?=[: ])/, (campo) => NOMBRES_GENERALES[campo] ?? campo);

// ---------------------------------------------------------------------------
// Filas
// ---------------------------------------------------------------------------

function leerCampos(expediente: ExpedienteTransferencia): Record<CampoExpediente, string> {
    return {
        iue: expediente.iue ?? "",
        ficha: expediente.ficha ?? "",
        nro_archivo: expediente.nro_archivo ?? "",
        observaciones: expediente.observaciones ?? "",
    };
}

// Lo que el backend informó sobre el expediente de esa posición
function estadoServidor(extraccion: ExtraccionTransferencia) {
    const errores = agruparMensajes(extraccion.errores).porIndice;
    const avisos = agruparMensajes(extraccion.advertencias).porIndice;

    return (indice: number) => ({
        id_expediente: extraccion.expedientes[indice]?.id_expediente ?? null,
        // Los de formato y repetidos (que nombran un campo o "repite") se recalculan
        // al corregir; del backend solo interesan los que dependen de la base
        erroresServidor: (errores.get(indice) ?? [])
            .filter(({ campo, texto }) => !campo && texto.includes("ya esta registrado"))
            .map(describirMensaje),
        avisos: (avisos.get(indice) ?? []).map(describirMensaje),
    });
}

export function toFilas(extraccion: ExtraccionTransferencia): FilaExpediente[] {
    const estado = estadoServidor(extraccion);

    return extraccion.borrador.expedientes.map((expediente, indice) => {
        const campos = leerCampos(expediente);
        return {
            ...emptyFila(),
            ...campos,
            original: { ...campos, posicion: indice },
            ...estado(indice),
        };
    });
}

// true si la fila no conserva los identificadores que leyó el backend
function fueCorregida(fila: FilaExpediente) {
    const { original } = fila;
    return (
        !original ||
        fila.iue !== original.iue ||
        fila.ficha !== original.ficha ||
        fila.nro_archivo !== original.nro_archivo
    );
}

// Aplica una nueva lectura del mismo archivo (p. ej. con otro juzgado) sin perder las
// correcciones: solo se actualiza lo que informa el backend de las filas sin corregir.
export function actualizarFilas(
    filas: FilaExpediente[],
    extraccion: ExtraccionTransferencia
): FilaExpediente[] {
    const estado = estadoServidor(extraccion);

    return filas.map((fila) =>
        fila.original && !fueCorregida(fila)
            ? { ...fila, ...estado(fila.original.posicion) }
            : { ...fila, ...SIN_ESTADO }
    );
}

// Muestra en cada fila los errores con que el backend rechazó la confirmación.
// Devuelve además los que no corresponden a ninguna fila.
export function aplicarErroresConfirmacion(filas: FilaExpediente[], errores: string[]) {
    const { generales, porIndice } = agruparMensajes(errores);

    return {
        generales: generales.map(describirGeneral),
        filas: filas.map((fila, indice) => ({
            ...fila,
            erroresServidor: (porIndice.get(indice) ?? []).map(describirMensaje),
        })),
    };
}

export function corregirFila(
    fila: FilaExpediente,
    campo: CampoExpediente,
    value: string
): FilaExpediente {
    const corregida = { ...fila, [campo]: value };
    // Con otros identificadores puede ser otro expediente: lo resuelve el backend al confirmar
    return campo === "observaciones"
        ? corregida
        : { ...corregida, ...SIN_ESTADO };
}

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

// Forma canónica del IUE (sin espacios ni ceros a la izquierda), o null si es inválido
function normalizarIue(value: string) {
    const iue = value.replace(/\s+/g, "");
    if (!IUE_PATTERN.test(iue)) return null;

    const [sede, numero, anio] = iue.split(/[-/]/);
    const esAnioValido =
        Number(anio) >= IUE_ANIO_MINIMO && Number(anio) <= new Date().getFullYear();

    return esAnioValido ? `${Number(sede)}-${Number(numero)}/${anio}` : null;
}

// Errores de cada fila, por key. Las filas sin errores no figuran
export function validarFilas(filas: FilaExpediente[]): Map<number, ErroresFila> {
    const { EXPEDIENTE_CAMPO_MAX_LENGTH, OBSERVACIONES_MAX_LENGTH } = TRANSFERENCIA_LIMITS;
    const resultado = new Map<number, ErroresFila>();
    // Posición (desde 1) de la primera fila con cada expediente, para detectar repetidos
    const vistos = new Map<string, number>();

    filas.forEach((fila, indice) => {
        const errores: ErroresFila = {};
        const iue = fila.iue.trim();
        const ficha = fila.ficha.trim();
        const nroArchivo = fila.nro_archivo.trim();

        const iueNormalizado = iue ? normalizarIue(iue) : null;
        if (iue && !iueNormalizado) {
            errores.iue = "Formato sede-número/año (p. ej. 2-12345/2024)";
        }
        if (ficha.length > EXPEDIENTE_CAMPO_MAX_LENGTH) {
            errores.ficha = `Hasta ${EXPEDIENTE_CAMPO_MAX_LENGTH} caracteres`;
        }
        if (nroArchivo.length > EXPEDIENTE_CAMPO_MAX_LENGTH) {
            errores.nro_archivo = `Hasta ${EXPEDIENTE_CAMPO_MAX_LENGTH} caracteres`;
        }
        if (fila.observaciones.trim().length > OBSERVACIONES_MAX_LENGTH) {
            errores.observaciones = `Hasta ${OBSERVACIONES_MAX_LENGTH} caracteres`;
        }
        if (!iue && !ficha && !nroArchivo) {
            errores.general = "Indique al menos uno de: IUE, ficha o número de archivo";
        }

        if (Object.keys(errores).length === 0) {
            const clave = iueNormalizado ?? JSON.stringify([ficha, nroArchivo]);
            const repetido = vistos.get(clave);
            if (repetido !== undefined) {
                errores.general = `Repite el expediente ${repetido}: corrija sus datos o quítelo`;
            } else {
                vistos.set(clave, indice + 1);
            }
        }

        if (Object.keys(errores).length > 0) {
            resultado.set(fila.key, errores);
        }
    });

    return resultado;
}

// Día actual en hora de Uruguay (YYYY-MM-DD), que es como el gateway interpreta la fecha
export const hoy = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo" }).format(new Date());

export function validarDatos(datos: DatosTransferencia, cantidad: number): ErroresDatos {
    const { USUARIO_RECEPTOR_MAX_LENGTH, OBSERVACIONES_MAX_LENGTH } = TRANSFERENCIA_LIMITS;
    const errores: ErroresDatos = {};

    if (datos.id_juzgado === null) {
        errores.id_juzgado = "Seleccione el juzgado que envía los expedientes";
    }

    const receptor = datos.usuario_receptor.trim();
    if (!receptor) {
        errores.usuario_receptor = REQUIRED;
    } else if (receptor.length > USUARIO_RECEPTOR_MAX_LENGTH) {
        errores.usuario_receptor = `Hasta ${USUARIO_RECEPTOR_MAX_LENGTH} caracteres`;
    }

    if (datos.fecha > hoy()) {
        errores.fecha = "La fecha no puede ser futura";
    }

    if (datos.observaciones.trim().length > OBSERVACIONES_MAX_LENGTH) {
        errores.observaciones = `Hasta ${OBSERVACIONES_MAX_LENGTH} caracteres`;
    }

    if (cantidad === 0) {
        errores.expedientes = "La transferencia debe tener al menos un expediente";
    }

    return errores;
}

export function toNuevaTransferencia(
    datos: DatosTransferencia & { id_juzgado: number },
    filas: FilaExpediente[]
): NuevaTransferencia {
    return {
        id_juzgado: datos.id_juzgado,
        usuario_receptor: datos.usuario_receptor.trim(),
        fecha: optional(datos.fecha),
        observaciones: optional(datos.observaciones),
        expedientes: filas.map((fila) => ({
            iue: optional(fila.iue),
            ficha: optional(fila.ficha),
            nro_archivo: optional(fila.nro_archivo),
            observaciones: optional(fila.observaciones),
        })),
    };
}
