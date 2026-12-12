import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { armarFilas, type FilaFuncionario } from "@/lib/metricas/porFuncionario";
import {
    SessionExpiredError,
    type MetricasFiltro,
} from "@/services/solicitudes/solicitudService";
import { getFuncionarios, getMetricasUsuario } from "@/services/users/userService";

type Status = "loading" | "success" | "error";

type Resultado = {
    filtro: MetricasFiltro;
    attempt: number;
    filas: FilaFuncionario[] | null;
};

// Métricas por funcionario (CU-12, paso 5). El backend las devuelve de a un
// usuario, así que se piden todas en paralelo. Si falla alguna, se informa el
// error de toda la vista: no se muestran datos incompletos como si estuvieran bien.
export default function useMetricasPorFuncionario(filtro: MetricasFiltro) {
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

        (async () => {
            const funcionarios = await getFuncionarios();
            const metricas = await Promise.all(
                funcionarios.map((funcionario) =>
                    getMetricasUsuario(funcionario.id_usuario, filtro)
                )
            );
            return armarFilas(funcionarios, metricas);
        })()
            .then((filas) => {
                if (!active) return;
                setResultado({ filtro, attempt, filas });
            })
            .catch((err) => {
                if (!active) return;

                if (err instanceof SessionExpiredError) {
                    void logoutRef.current();
                    return;
                }

                setResultado({ filtro, attempt, filas: null });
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

    const status: Status = !vigente ? "loading" : vigente.filas ? "success" : "error";

    return { status, filas: vigente?.filas ?? [], retry };
}
