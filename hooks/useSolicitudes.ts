
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import {
    getSolicitudes,
    updateEstadoSolicitud,
    SessionExpiredError,
    type FiltrosSolicitudes,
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
    // Filtros aplicados (vacío: listado completo)
    const [filtros, setFiltros] = useState<FiltrosSolicitudes>({});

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
        // El paso a "loading" lo hacen los handlers que disparan la consulta
        // (goToPage y retry); el estado inicial ya es "loading".
        let active = true;

        getSolicitudes(page, PAGE_SIZE, filtros)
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
    }, [page, attempt, filtros]);

    const retry = useCallback(() => {
        setStatus("loading");
        setAttempt((current) => current + 1);
    }, []);

    // Con cacheComponents, Next.js no desmonta la página al navegar: la oculta y
    // conserva su estado. Cada vez que se vuelve al listado (desde el menú, el
    // detalle o tras dar de alta una solicitud) se muestra completo, así que los
    // filtros se quitan al ocultarse. Al volver a mostrarse, el efecto de carga
    // se ejecuta de nuevo con el listado sin filtrar.
    useLayoutEffect(() => {
        return () => {
            setFiltros({});
            setPage(1);
            setStatus("loading");
        };
    }, []);

    // Aplica nuevos filtros (o los quita con {}) y vuelve a la primera página.
    // Siempre se crea un objeto nuevo, así la consulta se repite aunque los
    // filtros sean los mismos (p. ej. al buscar otra vez).
    const aplicarFiltros = useCallback((nuevos: FiltrosSolicitudes) => {
        setStatus("loading");
        setFiltros({ ...nuevos });
        setPage(1);
    }, []);

    const hayFiltros = Object.values(filtros).some(
        (valor) => valor !== undefined && valor !== ""
    );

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

    // Solo pasa a "loading" si la página cambia: si no, el efecto no se vuelve
    // a ejecutar y el spinner quedaría visible indefinidamente.
    const goToPage = useCallback(
        (target: number) => {
            const nueva = Math.min(Math.max(target, 1), Math.max(totalPages, 1));
            if (nueva === page) return;

            setStatus("loading");
            setPage(nueva);
        },
        [page, totalPages]
    );

    const nextPage = useCallback(() => goToPage(page + 1), [goToPage, page]);

    const previousPage = useCallback(() => goToPage(page - 1), [goToPage, page]);

    // Refleja una asignación recién guardada sin volver a pedir la página
    const updateAsignado = useCallback(
        (id_solicitud: number, asignado: Solicitud["asignado"]) => {
            setSolicitudes((current) =>
                current.map((solicitud) =>
                    solicitud.id_solicitud === id_solicitud
                        ? { ...solicitud, asignado }
                        : solicitud
                )
            );
        },
        []
    );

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
        filtros,
        hayFiltros,
        aplicarFiltros,
        updateEstado,
        updateAsignado,
    };
}