import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { SessionExpiredError, tieneValor } from "@/services/solicitudes/solicitudService";
import { getTransferencias } from "@/services/transferencias/transferenciaService";
import type { FiltrosTransferencias, TransferenciaListItem } from "@/types/transferencia";

type Status = "loading" | "success" | "error";

const PAGE_SIZE = 10;

// Listado de transferencias (CU-22), con la misma lógica que el de solicitudes
export default function useTransferencias() {
    const { logout } = useAuth();

    const [status, setStatus] = useState<Status>("loading");
    const [transferencias, setTransferencias] = useState<TransferenciaListItem[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    // Filtros aplicados (vacío: listado completo)
    const [filtros, setFiltros] = useState<FiltrosTransferencias>({});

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

        getTransferencias(page, PAGE_SIZE, filtros)
            .then((data) => {
                if (!active) return;

                setTransferencias(data.transferencias);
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
    // Al volver al listado (desde el menú o tras cargar una transferencia) se
    // muestra completo y actualizado, así que se quitan los filtros al ocultarse.
    useLayoutEffect(() => {
        return () => {
            setFiltros({});
            setPage(1);
            setStatus("loading");
        };
    }, []);

    // Aplica nuevos filtros (o los quita con {}) y vuelve a la primera página.
    // Siempre se crea un objeto nuevo, así la consulta se repite aunque sean los mismos
    const aplicarFiltros = useCallback((nuevos: FiltrosTransferencias) => {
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
        transferencias,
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
