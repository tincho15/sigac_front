import { nombreDeArchivo, type ArchivoDescargado } from "@/lib/descargas";
import { SessionExpiredError, tieneValor } from "@/services/solicitudes/solicitudService";
import type {
    ExtraccionTransferencia,
    FiltrosTransferencias,
    NuevaTransferencia,
    TransferenciaCreada,
    TransferenciasResponse,
} from "@/types/transferencia";

type ErrorResponse = {
    message?: string;
    // El middleware de roles del backend responde { error } en los 403
    error?: string;
    errors?: string[];
};

// Error del backend con todos los problemas encontrados: los que se refieren a un
// expediente indican su posición ("expedientes[3].iue ...")
export class TransferenciaServiceError extends Error {
    constructor(public readonly errores: string[]) {
        super(errores.join(". "));
        this.name = "TransferenciaServiceError";
    }
}

async function enviar<T>(url: string, init: RequestInit, mensajeError: string): Promise<T> {
    const response = await fetch(url, { method: "POST", ...init }).catch(() => {
        throw new TransferenciaServiceError(["No se pudo conectar con el servidor."]);
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: (T & ErrorResponse) | null = await response.json().catch(() => null);

    if (!response.ok || !data) {
        throw new TransferenciaServiceError(
            data?.errors?.length
                ? data.errors
                : [data?.message || data?.error || mensajeError]
        );
    }

    return data;
}

// Lee el PDF u ODS y devuelve un borrador para revisar. No guarda nada.
// Con id_juzgado (el que eligió el usuario) se reconocen además los expedientes sin
// IUE que ya están registrados en ese juzgado.
export function extraerTransferencia(
    archivo: File,
    idJuzgado?: number
): Promise<ExtraccionTransferencia> {
    const formData = new FormData();
    if (idJuzgado !== undefined) {
        formData.append("id_juzgado", String(idJuzgado));
    }
    formData.append("archivo", archivo);

    return enviar(
        "/api/transferencias/extraccion",
        { body: formData },
        "Error al cargar el archivo, vuelva a intentarlo."
    );
}

export function createTransferencia(
    transferencia: NuevaTransferencia
): Promise<TransferenciaCreada> {
    return enviar(
        "/api/transferencias",
        {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(transferencia),
        },
        "No se pudo registrar la transferencia."
    );
}

// Listado de transferencias (CU-22), de la más reciente a la más antigua.
// Solo se envían los filtros con valor: el backend rechaza parámetros vacíos.
export async function getTransferencias(
    page = 1,
    limit = 10,
    filtros: FiltrosTransferencias = {}
): Promise<TransferenciasResponse> {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
    });

    for (const [clave, valor] of Object.entries(filtros)) {
        if (tieneValor(valor)) {
            params.set(clave, String(valor));
        }
    }

    const response = await fetch(`/api/transferencias?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: TransferenciasResponse | null = await response.json().catch(() => null);

    if (!response.ok || data?.status !== "success" || !Array.isArray(data.transferencias)) {
        throw new Error("No se pudieron cargar las transferencias.");
    }

    return data;
}

// Mensaje del CU-16 (caso de error 3.1)
export const EXPORTACION_ERROR = "Error al exportar archivo, intente nuevamente";

// CSV de una transferencia registrada, para descargar (CU-16)
export async function exportarTransferencia(idTransferencia: number): Promise<ArchivoDescargado> {
    const response = await fetch(`/api/transferencias/${idTransferencia}/exportacion`, {
        method: "GET",
        cache: "no-store",
    }).catch(() => {
        throw new Error("No se pudo conectar con el servidor.");
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    if (!response.ok) {
        const data: ErrorResponse | null = await response.json().catch(() => null);
        throw new Error(data?.message || EXPORTACION_ERROR);
    }

    return {
        nombre:
            nombreDeArchivo(response.headers.get("Content-Disposition")) ??
            `transferencia-${idTransferencia}.csv`,
        contenido: await response.blob(),
    };
}
