// Catálogo tipo_solicitud precargado por el seed del gateway (prisma/seed.js).
// TODO: reemplazar por un endpoint de catálogo cuando el gateway lo exponga,
// para no depender de que los ids coincidan con el orden del seed.
export const TIPOS_SOLICITUD = [
    { id_tipo: 1, nombre: "Archivo" },
    { id_tipo: 2, nombre: "Desarchivo" },
    { id_tipo: 3, nombre: "Desarchivo interno" },
] as const;

// Límites de validación del gateway (src/validators/solicitud.validator.js)
export const SOLICITUD_LIMITS = {
    ORIGEN_MAX_LENGTH: 50,
    OBSERVACIONES_MAX_LENGTH: 2000,
    EXPEDIENTE_CAMPO_MAX_LENGTH: 50,
    MAX_EXPEDIENTES: 100,
} as const;

// IUE (Identificador Único de Expediente): sede-numero/anio, p. ej. 2-12345/2024
export const IUE_PATTERN = /^\d{1,4}-\d{1,8}\/\d{4}$/;

export const SOLICITUDES_PATH = "/solicitudes";
export const NEW_SOLICITUD_PATH = "/solicitudes/nueva";
export const METRICAS_PATH = "/metricas";

export const solicitudPath = (id: number | string) => `${SOLICITUDES_PATH}/${id}`;
export const editSolicitudPath = (id: number | string) => `${solicitudPath(id)}/editar`;
export const testigosSolicitudPath = (id: number | string) => `${solicitudPath(id)}/testigos`;

// Los testigos solo se generan mientras la solicitud está en este estado (el backend responde 409)
export const ESTADO_TESTIGOS = "En Proceso";

// Las solicitudes en estos estados no se pueden editar (el backend responde 409):
// para corregirlas primero hay que reabrirlas cambiando su estado
export const ESTADOS_FINALES = ["Finalizada", "Cancelada"];

// Carga de una solicitud desde su documento (CU-07). Mismos límites que el gateway
// (src/middlewares/upload.middleware.js): un PDF, un ODT o hasta 10 fotos, de hasta 10 MB
export const EXTRACCION_LIMITS = {
    ARCHIVO_MAX_MB: 10,
    MAX_FOTOS: 10,
} as const;

// El gateway reconoce el formato por el contenido; la extensión solo ayuda a elegir bien
export const FOTO_EXTENSIONES = [".jpg", ".jpeg", ".png"];
export const DOCUMENTO_EXTENSIONES = [".pdf", ".odt"];
