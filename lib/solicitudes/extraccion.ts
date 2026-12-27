import { EXTRACCION_LIMITS } from "@/config/solicitudes";
import {
    emptyExpediente,
    type ExpedienteFormData,
    type SolicitudFormData,
} from "@/lib/solicitudes/solicitudForm";
import type { DocumentoExtraido, ExtraccionSolicitud } from "@/types/solicitud";

// Carga de una solicitud a partir de su documento (CU-07): fotos, PDF u ODT.
// El backend lee el documento y devuelve un borrador con la forma del alta (CU-06).

// Lo que se vuelca en el formulario, más lo que se muestra para revisar
export type ResultadoExtraccion = {
    formData: SolicitudFormData;
    expedientes: ExpedienteFormData[];
    documento: DocumentoExtraido;
    errores: string[];
    advertencias: string[];
};

const MENSAJE_DE_EXPEDIENTE = /^expedientes\[(\d+)\](?:\.(\w+))?:?\s*(.*)$/;

const NOMBRES_DE_CAMPO: Record<string, string> = {
    id_tipo: "Tipo",
    origen: "Origen",
    observaciones: "Observaciones",
    id_juzgado: "Juzgado",
    juzgado: "Juzgado",
    fecha: "Fecha",
    iue: "IUE",
    ficha: "Ficha",
    nro_archivo: "Nº de archivo",
};

const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

// Pasa un mensaje del backend a un texto para el usuario: "expedientes[2].iue: ..."
// queda "Expediente 3 · IUE: ...", y "origen: ..." queda "Origen: ..."
export function describirMensaje(mensaje: string) {
    const match = MENSAJE_DE_EXPEDIENTE.exec(mensaje);

    if (match) {
        const [, indice, campo, texto] = match;
        const nombre = campo ? ` · ${NOMBRES_DE_CAMPO[campo] ?? campo}` : "";
        return `Expediente ${Number(indice) + 1}${nombre}: ${texto}`;
    }

    return capitalizar(
        mensaje.replace(/^(\w+)(?=:)/, (campo) => NOMBRES_DE_CAMPO[campo] ?? campo)
    );
}

// Convierte la respuesta del backend en los datos del formulario de alta. Los expedientes
// ya registrados conservan su id: si no se cambian sus identificadores, se envían por id
// para no duplicarlos
export function desdeExtraccion(extraccion: ExtraccionSolicitud): ResultadoExtraccion {
    const { borrador } = extraccion;

    const expedientes = extraccion.expedientes.map((leido, indice) => {
        const enBorrador = borrador.expedientes[indice];
        const registrado =
            enBorrador && "id_expediente" in enBorrador ? enBorrador.id_expediente : undefined;

        return {
            ...emptyExpediente(),
            ...(registrado !== undefined && { id_registrado: registrado }),
            iue: leido.iue ?? "",
            ficha: leido.ficha ?? "",
            nro_archivo: leido.nro_archivo ?? "",
            id_juzgado: leido.id_juzgado === null ? "" : String(leido.id_juzgado),
            observaciones: enBorrador?.observaciones ?? leido.observaciones ?? "",
        };
    });

    return {
        formData: {
            id_tipo: borrador.id_tipo ?? "",
            origen: borrador.origen ?? "",
            observaciones: borrador.observaciones ?? "",
        },
        // Sin expedientes leídos, una fila vacía para completar a mano
        expedientes: expedientes.length > 0 ? expedientes : [emptyExpediente()],
        documento: extraccion.documento,
        errores: extraccion.errores.map(describirMensaje),
        advertencias: extraccion.advertencias.map(describirMensaje),
    };
}

// true si el usuario todavía no escribió nada: el documento puede completarlo sin preguntar
export function formularioVacio(formData: SolicitudFormData, expedientes: ExpedienteFormData[]) {
    const vacio = (texto: string) => texto.trim() === "";

    return (
        formData.id_tipo === "" &&
        vacio(formData.origen) &&
        vacio(formData.observaciones) &&
        expedientes.every(
            (expediente) =>
                vacio(expediente.iue) &&
                vacio(expediente.ficha) &&
                vacio(expediente.nro_archivo) &&
                vacio(expediente.observaciones) &&
                expediente.id_juzgado === ""
        )
    );
}

const esFoto = (archivo: File) =>
    archivo.type.startsWith("image/") || /\.(jpe?g|png)$/i.test(archivo.name);

// Mismas reglas que el gateway, para avisar sin esperar la subida. El formato real lo
// comprueba el backend por el contenido. Devuelve el problema, o null si no hay
export function validarArchivos(archivos: File[]): string | null {
    const { MAX_FOTOS, ARCHIVO_MAX_MB } = EXTRACCION_LIMITS;

    if (archivos.length > 1 && !archivos.every(esFoto)) {
        return "Solo se pueden cargar varios archivos si todos son fotos";
    }
    if (archivos.length > MAX_FOTOS) {
        return `Puede cargar hasta ${MAX_FOTOS} fotos, una por hoja del formulario`;
    }
    if (archivos.some((archivo) => archivo.size > ARCHIVO_MAX_MB * 1024 * 1024)) {
        return `Cada archivo puede tener hasta ${ARCHIVO_MAX_MB} MB`;
    }
    return null;
}
