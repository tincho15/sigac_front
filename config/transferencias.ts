// No hay listado todavía: el gateway no expone GET /transferencias. Cuando exista, el
// menú debe llevar al listado y esta página quedar como "Cargar transferencia" (CU-15)
export const NEW_TRANSFERENCIA_PATH = "/transferencias/nueva";

// Límites de validación del gateway (src/middlewares/upload.middleware.js y
// src/validators/transferencia.validator.js)
export const TRANSFERENCIA_LIMITS = {
    ARCHIVO_MAX_MB: 10,
    USUARIO_RECEPTOR_MAX_LENGTH: 150,
    OBSERVACIONES_MAX_LENGTH: 2000,
    EXPEDIENTE_CAMPO_MAX_LENGTH: 50,
} as const;

// El gateway reconoce el formato por el contenido; la extensión solo ayuda a elegir bien
export const ARCHIVO_EXTENSIONES = [".pdf", ".ods"];
