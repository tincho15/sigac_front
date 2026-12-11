import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { getJuzgados } from "@/services/juzgados/juzgadoService";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import type { JuzgadoResumen } from "@/types/juzgado";

type CatalogoJuzgados = {
    status: "loading" | "error" | "success";
    juzgados: JuzgadoResumen[];
    error: string;
};

// El catálogo es el mismo para todos y casi no cambia: se pide una sola vez y lo
// comparten todos los buscadores (una solicitud puede tener muchos expedientes)
const CARGANDO: CatalogoJuzgados = { status: "loading", juzgados: [], error: "" };
let catalogo = CARGANDO;
let pidiendo = false;
const suscriptores = new Set<() => void>();

function actualizar(nuevo: CatalogoJuzgados) {
    catalogo = nuevo;
    suscriptores.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
    suscriptores.add(avisar);
    return () => {
        suscriptores.delete(avisar);
    };
}

// Solo rechaza si venció la sesión. Los demás errores quedan en el catálogo
async function cargar() {
    if (pidiendo || catalogo.status === "success") return;

    pidiendo = true;
    actualizar(CARGANDO);

    try {
        actualizar({ status: "success", juzgados: await getJuzgados(), error: "" });
    } catch (error) {
        if (error instanceof SessionExpiredError) throw error;

        actualizar({
            status: "error",
            juzgados: [],
            error:
                error instanceof Error
                    ? error.message
                    : "No se pudo obtener el listado de juzgados.",
        });
    } finally {
        pidiendo = false;
    }
}

// Catálogo de juzgados. Se pide al usarlo por primera vez
export default function useJuzgados() {
    const { logout } = useAuth();
    const estado = useSyncExternalStore(suscribir, () => catalogo, () => CARGANDO);

    // Evita repetir la consulta cuando cambia la referencia de logout
    const logoutRef = useRef(logout);

    useEffect(() => {
        logoutRef.current = logout;
    }, [logout]);

    const reintentar = useCallback(() => {
        cargar().catch(() => void logoutRef.current());
    }, []);

    useEffect(() => {
        reintentar();
    }, [reintentar]);

    return { ...estado, reintentar };
}
