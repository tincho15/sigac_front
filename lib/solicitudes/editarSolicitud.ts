import { ESTADOS_FINALES } from "@/config/solicitudes";
import {
    SessionExpiredError,
    SolicitudServiceError,
    type EstadoActualizado,
    type SolicitudEditada,
} from "@/services/solicitudes/solicitudService";
import type { SolicitudDetalle } from "@/types/solicitud";

// Guardado de la pantalla "Editar Solicitud": datos de la solicitud (CU-11) y
// estado (CU-10, curso alternativo 2.1). Son dos endpoints distintos del backend.

// Mensaje del CU-11 (caso de error 7.1)
export const SAVE_ERROR = "No se pudieron guardar los cambios. Por favor, intente nuevamente";

// Mensaje del CU-10 (caso de error 3.1)
export const ESTADO_ERROR =
    "No se pudo actualizar el estado de la solicitud. Por favor, intente nuevamente";

export function estaCerrada(nombreEstado: string) {
    return ESTADOS_FINALES.includes(nombreEstado);
}

// Los datos de una solicitud cerrada no se pueden modificar (el backend responde 409).
// Se habilitan si la solicitud está abierta o si en esta edición se la reabre.
export function datosEditables(estadoOriginal: string, estadoElegido: string) {
    return !estaCerrada(estadoOriginal) || !estaCerrada(estadoElegido);
}

export type ErrorGuardado = {
    titulo: string;
    detalle?: string;
};

export type ResultadoGuardado =
    | { ok: true }
    | {
          ok: false;
          // null cuando la sesión venció (se cierra la sesión, no se muestra error)
          error: ErrorGuardado | null;
          sessionExpired: boolean;
          // Lo que llegó a guardarse antes del error, para no reenviarlo al reintentar
          datosGuardados?: SolicitudDetalle;
          estadoGuardado?: EstadoActualizado;
      };

type GuardarEdicionParams = {
    idSolicitud: number;
    estadoOriginal: string;
    // Cambios de datos ya armados (vacío si no hay)
    cambios: SolicitudEditada;
    // Nuevo estado, o undefined si no cambió
    idEstado?: number;
    acciones: {
        updateSolicitud: (id: number, cambios: SolicitudEditada) => Promise<SolicitudDetalle>;
        updateEstado: (id: number, idEstado: number) => Promise<EstadoActualizado>;
    };
};

function errorDatos(error: unknown): ErrorGuardado {
    // Datos inválidos, sin permisos o solicitud cerrada (4xx): el mensaje del
    // backend indica qué corregir. Error del servidor o de conexión: el del CU-11.
    const httpStatus = error instanceof SolicitudServiceError ? error.status : 0;

    return httpStatus >= 400 && httpStatus < 500 && error instanceof Error
        ? { titulo: "No se pudieron guardar los cambios", detalle: error.message }
        : { titulo: SAVE_ERROR };
}

// Guarda los datos y el estado en el orden que acepta el backend:
// - solicitud abierta: primero los datos y después el estado (si se cierra,
//   los datos ya quedaron guardados);
// - solicitud cerrada que se reabre: primero el estado y después los datos.
// Si un paso falla, no se ejecuta el siguiente y se informa qué llegó a guardarse.
export async function guardarEdicion({
    idSolicitud,
    estadoOriginal,
    cambios,
    idEstado,
    acciones,
}: GuardarEdicionParams): Promise<ResultadoGuardado> {
    const hayDatos = Object.keys(cambios).length > 0;
    const pasos: ("datos" | "estado")[] = [];

    if (estaCerrada(estadoOriginal)) {
        if (idEstado !== undefined) pasos.push("estado");
        if (hayDatos) pasos.push("datos");
    } else {
        if (hayDatos) pasos.push("datos");
        if (idEstado !== undefined) pasos.push("estado");
    }

    let datosGuardados: SolicitudDetalle | undefined;
    let estadoGuardado: EstadoActualizado | undefined;

    for (const paso of pasos) {
        try {
            if (paso === "datos") {
                datosGuardados = await acciones.updateSolicitud(idSolicitud, cambios);
            } else {
                estadoGuardado = await acciones.updateEstado(idSolicitud, idEstado as number);
            }
        } catch (error) {
            if (error instanceof SessionExpiredError) {
                return { ok: false, error: null, sessionExpired: true, datosGuardados, estadoGuardado };
            }

            const resultado: ErrorGuardado =
                paso === "datos" ? errorDatos(error) : { titulo: ESTADO_ERROR };

            // Si el paso anterior se guardó, se avisa para que el usuario sepa qué falta
            if (paso === "estado" && datosGuardados) {
                resultado.detalle = "Los demás cambios de la solicitud sí se guardaron.";
            }
            if (paso === "datos" && estadoGuardado) {
                const previo = resultado.detalle?.trim().replace(/\.*$/, ".");
                resultado.detalle = [previo, "El cambio de estado sí se guardó."]
                    .filter(Boolean)
                    .join(" ");
            }

            return { ok: false, error: resultado, sessionExpired: false, datosGuardados, estadoGuardado };
        }
    }

    return { ok: true };
}
