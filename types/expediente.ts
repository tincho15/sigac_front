import type { JuzgadoResumen } from "@/types/juzgado";

// Fila del listado de expedientes (GET /expedientes). Un expediente se identifica por
// al menos uno de los tres campos: los demás pueden faltar
export type ExpedienteListItem = {
    id_expediente: number;
    iue: string | null;
    ficha: string | null;
    nro_archivo: string | null;
    juzgado: JuzgadoResumen;
};

// Filtros del listado. Los de texto buscan coincidencias parciales
export type FiltrosExpedientes = {
    iue?: string;
    nro_archivo?: string;
    ficha?: string;
    id_juzgado?: number;
};

export type ExpedientesResponse = {
    status: string;
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    expedientes: ExpedienteListItem[];
};

// Corrección de un expediente (PATCH /expedientes/:id): solo se envían los datos que
// cambiaron. null borra un identificador
export type CambiosExpediente = {
    iue?: string | null;
    ficha?: string | null;
    nro_archivo?: string | null;
    id_juzgado?: number;
};
