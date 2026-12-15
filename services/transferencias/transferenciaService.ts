import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import type {
    ExtraccionTransferencia,
    NuevaTransferencia,
    TransferenciaCreada,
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
