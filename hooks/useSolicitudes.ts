
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import {
    getSolicitudes,
    updateEstadoSolicitud,
    SessionExpiredError,
    type Solicitud,
} from "@/services/solicitudes/solicitudService";

type Status = "loading" | "success" | "error";

const PAGE_SIZE = 10;

export default function useSolicitudes() {
    const { logout } = useAuth();

    const [status, setStatus] = useState<Status>("loading");
    const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);

    // Cada reintento incrementa el contador y vuelve a ejecutar la consulta.
    const [attempt, setAttempt] = useState(0);

    // Evita repetir consultas cuando cambia la referencia de logout.
    const logoutRef = useRef(logout);

    useEffect(() => {
        logoutRef.current = logout;
    }, [logout]);

    // El estado "loading" lo fijan la carga inicial (valor por defecto) y las
    // acciones que piden otra consulta (cambio de pagina y reintento), no el efecto.
    useEffect(() => {
        let active = true;

        getSolicitudes(page, PAGE_SIZE)
            .then((data) => {
                if (!active) return;

                setSolicitudes(data.solicitudes);
                setTotal(data.total);
                setTotalPages(data.totalPages);
                setStatus("success");
            })
            .catch((error) => {
                if (!active) return;

                if (error instanceof SessionExpiredError) {
                    void logoutRef.current();
                    return;
                }

                setStatus("error");
            });

        return () => {
            active = false;
        };
    }, [page, attempt]);

    const retry = useCallback(() => {
        setStatus("loading");
        setAttempt((current) => current + 1);
    }, []);

    // Cambia el estado de una solicitud y actualiza la fila sin recargar el listado.
    // Si falla, el listado queda como estaba y el error se propaga a quien llama.
    const updateEstado = useCallback(
        async (idSolicitud: number, idEstado: number) => {
            try {
                const actualizada = await updateEstadoSolicitud(idSolicitud, idEstado);

                setSolicitudes((current) =>
                    current.map((solicitud) =>
                        solicitud.id_solicitud === actualizada.id_solicitud
                            ? {
                                  ...solicitud,
                                  estado: actualizada.estado,
                                  fecha_fin: actualizada.fecha_fin,
                              }
                            : solicitud
                    )
                );
            } catch (error) {
                if (error instanceof SessionExpiredError) {
                    void logoutRef.current();
                }

                throw error;
            }
        },
        []
    );

    // Solo se marca "loading" si la pagina cambia: si no, el efecto no vuelve
    // a ejecutarse y la vista quedaria cargando indefinidamente.
    const nextPage = useCallback(() => {
        if (page >= totalPages) return;
        setStatus("loading");
        setPage(page + 1);
    }, [page, totalPages]);

    const previousPage = useCallback(() => {
        if (page <= 1) return;
        setStatus("loading");
        setPage(page - 1);
    }, [page]);

    return {
        status,
        solicitudes,
        total,
        page,
        totalPages,
        pageSize: PAGE_SIZE,
        nextPage,
        previousPage,
        retry,
        updateEstado,
    };
}
