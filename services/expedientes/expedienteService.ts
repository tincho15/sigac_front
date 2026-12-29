import { SessionExpiredError, tieneValor } from "@/services/solicitudes/solicitudService";
import type { ExpedientesResponse, FiltrosExpedientes } from "@/types/expediente";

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
