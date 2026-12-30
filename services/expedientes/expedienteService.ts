import {
    SessionExpiredError,
    SolicitudServiceError,
    tieneValor,
} from "@/services/solicitudes/solicitudService";
import type {
    CambiosExpediente,
    ExpedientesResponse,
    FiltrosExpedientes,
} from "@/types/expediente";

export const UPDATE_ERROR = "No se pudieron guardar los cambios. Por favor, intente nuevamente";

// Listado de expedientes, del último registrado al primero.
// Solo se envían los filtros con valor: el backend rechaza parámetros vacíos.
export async function getExpedientes(
    page = 1,
    limit = 10,
    filtros: FiltrosExpedientes = {}
): Promise<ExpedientesResponse> {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
    });

    for (const [clave, valor] of Object.entries(filtros)) {
        if (tieneValor(valor)) {
            params.set(clave, String(valor));
        }
    }

    const response = await fetch(`/api/expedientes?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: ExpedientesResponse | null = await response.json().catch(() => null);

    if (!response.ok || data?.status !== "success" || !Array.isArray(data.expedientes)) {
        throw new Error("No se pudieron cargar los expedientes.");
    }

    return data;
}

// Corrige los datos de un expediente. El cambio se ve en todas las solicitudes y
// transferencias que lo incluyen.
export async function updateExpediente(id: number, cambios: CambiosExpediente): Promise<void> {
    const response = await fetch(`/api/expedientes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cambios),
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    if (!response.ok) {
        const data: { message?: string; error?: string; errors?: string[] } | null =
            await response.json().catch(() => null);

        throw new SolicitudServiceError(
            data?.errors?.join(". ") || data?.message || data?.error || UPDATE_ERROR,
            response.status
        );
    }
}
