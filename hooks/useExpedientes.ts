import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { SessionExpiredError, tieneValor } from "@/services/solicitudes/solicitudService";
import { getExpedientes } from "@/services/expedientes/expedienteService";
import type { FiltrosExpedientes, ExpedienteListItem } from "@/types/expediente";

type Status = "loading" | "success" | "error";

const PAGE_SIZE = 10;

// Listado de expedientes, con la misma lógica que el de transferencias
export default function useExpedientes() {
    const { logout } = useAuth();

    const [status, setStatus] = useState<Status>("loading");
    const [expedientes, setExpedientes] = useState<ExpedienteListItem[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    // Filtros aplicados (vacío: listado completo)
    const [filtros, setFiltros] = useState<FiltrosExpedientes>({});

    // Cada reintento incrementa el contador y vuelve a ejecutar la consulta
    const [attempt, setAttempt] = useState(0);

    // Evita repetir consultas cuando cambia la referencia de logout
    const logoutRef = useRef(logout);

    useEffect(() => {
        logoutRef.current = logout;
    }, [logout]);

    // El paso a "loading" lo hacen las acciones que piden otra consulta
    // (cambio de página, filtros y reintento); el estado inicial ya es "loading"
    useEffect(() => {
        let active = true;

        getExpedientes(page, PAGE_SIZE, filtros)
            .then((data) => {
                if (!active) return;

                // La página dejó de existir (p. ej. se editó su único expediente y ya no
                // cumple los filtros): se pide la última que haya, sin salir de "loading"
                if (data.expedientes.length === 0 && page > 1) {
                    setPage(Math.min(page - 1, Math.max(data.totalPages, 1)));
                    return;
                }

                setExpedientes(data.expedientes);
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

    // Con cacheComponents, Next.js oculta la página al navegar sin desmontarla.
    // Al volver al listado se muestra completo y actualizado, así que se quitan los
    // filtros al ocultarse.
    useLayoutEffect(() => {
        return () => {
            setFiltros({});
            setPage(1);
            setStatus("loading");
        };
    }, []);

    // Aplica nuevos filtros (o los quita con {}) y vuelve a la primera página.
    // Siempre se crea un objeto nuevo, así la consulta se repite aunque sean los mismos
    const aplicarFiltros = useCallback((nuevos: FiltrosExpedientes) => {
        setStatus("loading");
        setFiltros({ ...nuevos });
        setPage(1);
    }, []);

    const hayFiltros = Object.values(filtros).some(tieneValor);

    // Solo pasa a "loading" si la página cambia: si no, el efecto no se vuelve
    // a ejecutar y el spinner quedaría visible indefinidamente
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

    return {
        status,
        expedientes,
        total,
        page,
        totalPages,
        pageSize: PAGE_SIZE,
        nextPage,
        previousPage,
        retry,
        hayFiltros,
        aplicarFiltros,
    };
}
