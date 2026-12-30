import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { descargarArchivo } from "@/lib/descargas";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import {
    EXPORTACION_ERROR,
    exportarTransferencia,
} from "@/services/transferencias/transferenciaService";

// Exportación del CSV de una transferencia desde el listado (CU-16). Se exporta una
// por vez: mientras se genera un archivo, los demás botones quedan deshabilitados
export default function useExportarTransferencia() {
    const { logout } = useAuth();

    // Transferencia que se está exportando (null: ninguna)
    const [exportando, setExportando] = useState<number | null>(null);
    const [error, setError] = useState("");

    // Evita dos exportaciones a la vez por doble clic antes de que se re-renderice
    const ocupadoRef = useRef(false);

    // Evita repetir el efecto cuando cambia la referencia de logout
    const logoutRef = useRef(logout);
    useEffect(() => {
        logoutRef.current = logout;
    }, [logout]);

    const exportar = useCallback(async (idTransferencia: number) => {
        if (ocupadoRef.current) return;

        ocupadoRef.current = true;
        setExportando(idTransferencia);
        setError("");

        try {
            descargarArchivo(await exportarTransferencia(idTransferencia));
        } catch (err) {
            if (err instanceof SessionExpiredError) {
                void logoutRef.current();
                return;
            }

            setError(err instanceof Error && err.message ? err.message : EXPORTACION_ERROR);
        } finally {
            ocupadoRef.current = false;
            setExportando(null);
        }
    }, []);

    const cerrarError = useCallback(() => setError(""), []);

    return { exportando, error, exportar, cerrarError };
}
