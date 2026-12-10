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

// Resultado de una consulta, junto con el filtro y el intento que lo produjeron
type Resultado = {
    filtro: MetricasFiltro;
    attempt: number;
    metricas: MetricasSolicitudes | null;
    error: string;
};

// Métricas generales para el rango recibido. Cada cambio de filtro (o reintento)
// vuelve a consultar. Mientras el último resultado no corresponda al filtro e
// intento actuales, la vista está cargando.
export default function useMetricasSolicitudes(filtro: MetricasFiltro) {
    const { logout } = useAuth();

    const [attempt, setAttempt] = useState(0);
    const [resultado, setResultado] = useState<Resultado | null>(null);

    // Evita repetir consultas cuando cambia la referencia de logout.
    const logoutRef = useRef(logout);

    useEffect(() => {
        logoutRef.current = logout;
    }, [logout]);

    useEffect(() => {
        let active = true;

        getMetricasSolicitudes(filtro)
            .then((metricas) => {
                if (!active) return;
                setResultado({ filtro, attempt, metricas, error: "" });
            })
            .catch((err) => {
                if (!active) return;

                if (err instanceof SessionExpiredError) {
                    void logoutRef.current();
                    return;
                }

                setResultado({
                    filtro,
                    attempt,
                    metricas: null,
                    error: err instanceof Error ? err.message : DEFAULT_ERROR,
                });
            });

        return () => {
            active = false;
        };
    }, [filtro, attempt]);

    const retry = useCallback(() => {
        setAttempt((current) => current + 1);
    }, []);

    const vigente =
        resultado !== null && resultado.filtro === filtro && resultado.attempt === attempt
            ? resultado
            : null;

    const status: Status = !vigente ? "loading" : vigente.metricas ? "success" : "error";

    return {
        status,
        metricas: vigente?.metricas ?? null,
        error: vigente?.error ?? "",
        retry,
    };
}
