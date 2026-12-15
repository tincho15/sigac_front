import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import type { JuzgadoResumen } from "@/types/juzgado";

type ErrorResponse = {
    message?: string;
    // El middleware de roles del backend responde { error } en los 403
    error?: string;
};

// Catálogo completo de juzgados, ordenado por nombre
export async function getJuzgados(): Promise<JuzgadoResumen[]> {
    const response = await fetch("/api/juzgados", { cache: "no-store" }).catch(() => {
        throw new Error("No se pudo conectar con el servidor.");
    });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: JuzgadoResumen[] | ErrorResponse | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !Array.isArray(data)) {
        const errorData = data && !Array.isArray(data) ? data : null;
        throw new Error(
            errorData?.message || errorData?.error || "No se pudo obtener el listado de juzgados."
        );
    }

    return data;
}
