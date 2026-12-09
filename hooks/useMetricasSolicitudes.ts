import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import {
    getMetricasSolicitudes,
    SessionExpiredError,
    type MetricasFiltro,
    type MetricasSolicitudes,
} from "@/services/solicitudes/solicitudService";

type Status = "loading" | "success" | "error";

const DEFAULT_ERROR = "No se pudieron obtener las métricas.";

export default function useMetricasSolicitudes() {
    const { logout } = useAuth();

    const [status, setStatus] = useState<Status>("loading");
    const [metricas, setMetricas] = useState<MetricasSolicitudes | null>(null);
    const [error, setError] = useState("");

    // Rango aplicado: cada cambio (o reintento) vuelve a ejecutar la consulta
    const [filtro, setFiltro] = useState<MetricasFiltro>({});
    const [attempt, setAttempt] = useState(0);

    // Evita repetir consultas cuando cambia la referencia de logout.
    const logoutRef = useRef(logout);

    useEffect(() => {
        logoutRef.current = logout;
    }, [logout]);

    // El paso a "loading" lo hacen los handlers que disparan la consulta
    // (applyFiltro y retry); el estado inicial ya es "loading".
    useEffect(() => {
        let active = true;

        getMetricasSolicitudes(filtro)
            .then((data) => {
                if (!active) return;

                setMetricas(data);
                setStatus("success");
            })
            .catch((err) => {
                if (!active) return;

                if (err instanceof SessionExpiredError) {
                    void logoutRef.current();
                    return;
                }

                setError(err instanceof Error ? err.message : DEFAULT_ERROR);
                setStatus("error");
            });

        return () => {
            active = false;
        };
    }, [filtro, attempt]);

    const applyFiltro = useCallback((nuevo: MetricasFiltro) => {
        setStatus("loading");
        setFiltro(nuevo);
    }, []);

    const retry = useCallback(() => {
        setStatus("loading");
        setAttempt((current) => current + 1);
    }, []);

    return { status, metricas, error, filtro, applyFiltro, retry };
}
