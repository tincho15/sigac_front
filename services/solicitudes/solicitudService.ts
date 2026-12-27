import type { DocumentoExtraido, ExtraccionSolicitud, SolicitudDetalle } from "@/types/solicitud";
import type { Testigo } from "@/types/testigo";

export type Solicitud = {
    id_solicitud: number;
    fecha_inicio: string;
    // null mientras la solicitud no se finalice
    fecha_fin: string | null;
    origen: string;
    tipo: {
        id_tipo: number;
        nombre: string;
    };
    estado: {
        id_estado: number;
        nombre: string;
    };
    cantidad_expedientes: number;
    // Funcionario con la asignación vigente (null si está pendiente de asignación)
    asignado: {
        id_usuario: number;
        nombre: string;
    } | null;
};

export type SolicitudesResponse = {
    status: "success";
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    solicitudes: Solicitud[];
};

type ErrorResponse = {
    status?: "error";
    message?: string;
    // El middleware de roles del backend responde { error } en los 403
    error?: string;
    errors?: string[];
};

// El backend rechazó el token: la sesión venció o fue revocada
export class SessionExpiredError extends Error {
    constructor() {
        super("La sesión no es válida o ha expirado.");
        this.name = "SessionExpiredError";
    }
}

// Error con el código HTTP para que la vista distinga 401 / 403 / 404
export class SolicitudServiceError extends Error {
    constructor(message: string, public readonly status: number) {
        super(message);
        this.name = "SolicitudServiceError";
    }
}

// Filtros del listado (GET /solicitudes). Se combinan: la solicitud debe cumplir
// todos (CU-17). Los del expediente buscan solicitudes que contengan un
// expediente que cumpla todos los enviados (CU-14).
export type FiltrosSolicitudes = {
    id_solicitud?: number;
    // Uno o varios estados: la solicitud debe estar en alguno de ellos
    id_estado?: number[];
    // Rango de fecha de creación, YYYY-MM-DD, ambos inclusivos
    fecha_desde?: string;
    fecha_hasta?: string;
    iue?: string;
    nro_archivo?: string;
    id_juzgado?: number;
};

// Un filtro sin valor (vacío o lista vacía) no se envía ni cuenta como aplicado
export function tieneValor(valor: unknown) {
    if (Array.isArray(valor)) return valor.length > 0;
    return valor !== undefined && valor !== "";
}

export async function getSolicitudes(
    page = 1,
    limit = 10,
    filtros: FiltrosSolicitudes = {}
): Promise<SolicitudesResponse> {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
    });

    // Solo se envían los filtros con valor: el backend rechaza parámetros vacíos.
    // Los estados van separados por coma (?id_estado=1,2).
    for (const [clave, valor] of Object.entries(filtros)) {
        if (tieneValor(valor)) {
            params.set(clave, Array.isArray(valor) ? valor.join(",") : String(valor));
        }
    }

    const response = await fetch(`/api/solicitudes?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: SolicitudesResponse | null = await response
        .json()
        .catch(() => null);

    if (
        !response.ok ||
        data?.status !== "success" ||
        !Array.isArray(data.solicitudes)
    ) {
        throw new Error(
            "No se pudieron cargar las solicitudes."
        );
    }

    return data;
}

export type EstadoActualizado = {
    id_solicitud: number;
    // Fecha de cierre: se registra al pasar a Finalizada o Cancelada y vuelve a null en otro estado
    fecha_fin: string | null;
    estado: {
        id_estado: number;
        nombre: string;
    };
};

type EstadoResponse = ErrorResponse & {
    solicitud?: EstadoActualizado;
};

export async function updateEstadoSolicitud(
    id: number,
    idEstado: number
): Promise<EstadoActualizado> {
    const response = await fetch(`/api/solicitudes/${id}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_estado: idEstado }),
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: EstadoResponse | null = await response.json().catch(() => null);

    if (!response.ok || data?.status === "error" || !data?.solicitud) {
        throw new SolicitudServiceError(
            data?.message || "No se pudo actualizar el estado de la solicitud.",
            response.ok ? 502 : response.status
        );
    }

    return data.solicitud;
}

export async function getSolicitudDetalle(id: string): Promise<SolicitudDetalle> {
    const response = await fetch(`/api/solicitudes/${encodeURIComponent(id)}`, {
        method: "GET",
        cache: "no-store",
    });

    const data: (SolicitudDetalle & ErrorResponse) | ErrorResponse | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !data || !("id_solicitud" in data)) {
        const message = data?.errors?.join(". ")
            || data?.message
            || "No se pudo obtener la solicitud.";

        throw new SolicitudServiceError(message, response.ok ? 502 : response.status);
    }

    return data;
}

// Genera los testigos de la solicitud (uno por expediente). El backend no guarda
// nada: cada llamada los arma de nuevo con los datos actuales.
export async function getTestigos(id: string): Promise<Testigo[]> {
    const response = await fetch(`/api/solicitudes/${encodeURIComponent(id)}/testigos`, {
        method: "GET",
        cache: "no-store",
    });

    const data: ({ testigos?: Testigo[] } & ErrorResponse) | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !Array.isArray(data?.testigos)) {
        const message = data?.errors?.join(". ")
            || data?.message
            || data?.error
            || "No se pudieron generar los testigos.";

        throw new SolicitudServiceError(message, response.ok ? 502 : response.status);
    }

    return data.testigos;
}

// Expediente ya vinculado en la edición. Además de las observaciones del vínculo,
// se envían solo los datos del expediente que cambiaron (null borra un identificador).
// La corrección se aplica al expediente en todas las solicitudes que lo incluyen.
export type ExpedienteEditado = {
    id_expediente: number;
    observaciones?: string;
    iue?: string | null;
    ficha?: string | null;
    nro_archivo?: string | null;
    id_juzgado?: number;
};

// Edición de una solicitud (CU-11): solo se envían los campos que cambiaron.
// expedientes, si se envía, es la lista completa: los que no estén se desvinculan.
export type SolicitudEditada = {
    id_tipo?: number;
    origen?: string;
    observaciones?: string | null;
    expedientes?: (ExpedienteEditado | NuevoExpediente)[];
};

export async function updateSolicitud(
    id: number,
    cambios: SolicitudEditada
): Promise<SolicitudDetalle> {
    const response = await fetch(`/api/solicitudes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cambios),
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: (SolicitudDetalle & ErrorResponse) | ErrorResponse | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !data || !("id_solicitud" in data)) {
        const message = data?.errors?.join(". ")
            || data?.message
            || data?.error
            || "No se pudieron guardar los cambios.";

        throw new SolicitudServiceError(message, response.ok ? 502 : response.status);
    }

    return data;
}

// Respuesta de POST /solicitudes/:id/asignaciones (Backend/src/dtos/asignacion.dto.js)
export type AsignacionCreada = {
    id_asignacion: number;
    id_solicitud: number;
    fecha_asignacion: string;
    asignado: { id_usuario: number; nombre: string };
};

export async function asignarSolicitud(
    id_solicitud: number,
    id_asignado: number
): Promise<AsignacionCreada> {
    const response = await fetch(`/api/solicitudes/${id_solicitud}/asignaciones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_asignado }),
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: ({ asignacion?: AsignacionCreada } & ErrorResponse) | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !data?.asignacion) {
        const message = data?.errors?.join(". ")
            || data?.message
            || data?.error
            || "No se pudo asignar la solicitud.";

        throw new SolicitudServiceError(message, response.ok ? 502 : response.status);
    }

    return data.asignacion;
}

// Expediente indicado por sus datos. El backend reutiliza el expediente si ya
// existe uno con el mismo IUE (y datos coincidentes) o lo registra si es nuevo.
export type NuevoExpediente = {
    iue?: string;
    ficha?: string;
    nro_archivo?: string;
    id_juzgado: number;
    observaciones?: string;
};

// Expediente ya registrado, que se vincula por su id (p. ej. reconocido al leer el documento)
export type ExpedienteRegistrado = {
    id_expediente: number;
    observaciones?: string;
};

export type NuevaSolicitud = {
    id_tipo: number;
    origen: string;
    observaciones?: string;
    expedientes: (NuevoExpediente | ExpedienteRegistrado)[];
    // Si se cargó desde un documento: el que devolvió extraerSolicitud
    documento?: DocumentoExtraido;
};

export type SolicitudCreada = {
    id_solicitud: number;
    fecha_inicio: string;
    fecha_fin: string | null;
    origen: string;
    observaciones: string | null;
    tipo: { id_tipo: number; nombre: string };
    estado: { id_estado: number; nombre: string };
    pendiente_asignacion: boolean;
};

export async function createSolicitud(
    solicitud: NuevaSolicitud
): Promise<SolicitudCreada> {
    const response = await fetch("/api/solicitudes", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(solicitud),
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: (SolicitudCreada & ErrorResponse) | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !data) {
        // El backend devuelve errors[] (validación), message o error (permisos)
        const errorMessage = data?.errors?.join(". ")
            || data?.message
            || data?.error
            || "No se pudo registrar la solicitud.";

        throw new Error(errorMessage);
    }

    return data;
}

// Respuesta de GET /solicitudes/metricas (Backend/src/controllers/solicitud.controller.js)
export type MetricaEstado = {
    id_estado: number;
    nombre: string;
    cantidad: number;
};

export type MetricasSolicitudes = {
    status: "success";
    // Rango aplicado (YYYY-MM-DD); null si ese extremo quedó abierto
    fecha_desde: string | null;
    fecha_hasta: string | null;
    total: number;
    // Todos los estados del catálogo, también los que no tienen solicitudes
    estados: MetricaEstado[];
};

// Rango de fechas de creación, ambos extremos opcionales e inclusivos (YYYY-MM-DD)
export type MetricasFiltro = {
    fecha_desde?: string;
    fecha_hasta?: string;
};

export async function getMetricasSolicitudes(
    { fecha_desde, fecha_hasta }: MetricasFiltro = {}
): Promise<MetricasSolicitudes> {
    const params = new URLSearchParams();
    if (fecha_desde) params.set("fecha_desde", fecha_desde);
    if (fecha_hasta) params.set("fecha_hasta", fecha_hasta);

    const query = params.toString();

    const response = await fetch(
        `/api/solicitudes/metricas${query ? `?${query}` : ""}`,
        { method: "GET", cache: "no-store" }
    );

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: MetricasSolicitudes | ErrorResponse | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || data?.status !== "success" || !Array.isArray(data.estados)) {
        // Una respuesta 2xx sin la forma esperada no trae mensaje de error
        const failure: ErrorResponse | null =
            data && data.status !== "success" ? data : null;

        const message = failure?.errors?.join(". ")
            || failure?.message
            || failure?.error
            || "No se pudieron obtener las métricas.";

        throw new SolicitudServiceError(message, response.ok ? 502 : response.status);
    }

    return data;
}

// Lee el documento de una solicitud (un PDF, un ODT o las fotos del formulario) y
// devuelve un borrador para revisar (CU-07). No guarda nada. Con signal se puede cancelar
export async function extraerSolicitud(
    archivos: File[],
    signal?: AbortSignal
): Promise<ExtraccionSolicitud> {
    const formData = new FormData();
    for (const archivo of archivos) {
        formData.append("archivos", archivo);
    }

    let response: Response;
    try {
        response = await fetch("/api/solicitudes/extraccion", {
            method: "POST",
            body: formData,
            signal,
        });
    } catch (error) {
        // Cancelada por el usuario: quien llama la distingue por su signal
        if (signal?.aborted) throw error;
        throw new Error("No se pudo conectar con el servidor.");
    }

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: (ExtraccionSolicitud & ErrorResponse) | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !data) {
        throw new Error(
            data?.errors?.join(". ")
                || data?.message
                || data?.error
                || "No se pudo leer el documento. Por favor, intente nuevamente."
        );
    }

    return data;
}
