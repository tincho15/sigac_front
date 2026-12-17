// Carga de transferencias (CU-15). Reflejan las respuestas del backend
// (Backend/src/services/transferencia.service.js y src/dtos/transferencia.dto.js).

import type { JuzgadoResumen } from "@/types/juzgado";

// Expediente tal como lo acepta POST /transferencias. Los datos vacíos no se envían
export type ExpedienteTransferencia = {
    iue?: string;
    ficha?: string;
    nro_archivo?: string;
    observaciones?: string;
};

export type NuevaTransferencia = {
    id_juzgado: number;
    usuario_receptor: string;
    // YYYY-MM-DD. Sin fecha, el backend registra la actual
    fecha?: string;
    observaciones?: string;
    expedientes: ExpedienteTransferencia[];
};

// Respuesta de POST /transferencias/extraccion: lo leído del archivo, sin guardar nada
export type ExtraccionTransferencia = {
    metodo: string | null;
    borrador: Partial<Omit<NuevaTransferencia, "expedientes">> & {
        expedientes: ExpedienteTransferencia[];
    };
    juzgado_extraido: string | null;
    departamento_extraido: string | null;
    juzgados_sugeridos: JuzgadoResumen[];
    // En el orden del borrador. id_expediente es null si no está registrado
    expedientes: { id_expediente: number | null }[];
    // Los que se refieren a un expediente empiezan con "expedientes[<índice>]"
    errores: string[];
    advertencias: string[];
};

export type TransferenciaCreada = {
    id_transferencia: number;
    fecha: string;
    usuario_receptor: string;
    juzgado: JuzgadoResumen;
    expedientes: { id_expediente: number }[];
};

// Fila del listado de transferencias (GET /transferencias, CU-22)
export type TransferenciaListItem = {
    id_transferencia: number;
    fecha: string;
    usuario_receptor: string;
    juzgado: JuzgadoResumen;
    registrada_por: { id_usuario: number; nombre: string };
    cantidad_expedientes: number;
};

// Filtros del listado. Fechas YYYY-MM-DD, ambas inclusivas
export type FiltrosTransferencias = {
    id_juzgado?: number;
    fecha_desde?: string;
    fecha_hasta?: string;
};

export type TransferenciasResponse = {
    status: string;
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    transferencias: TransferenciaListItem[];
};
