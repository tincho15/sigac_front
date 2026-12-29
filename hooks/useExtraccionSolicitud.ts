import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import {
    desdeExtraccion,
    validarArchivos,
    type ResultadoExtraccion,
} from "@/lib/solicitudes/extraccion";
import { extraerSolicitud, SessionExpiredError } from "@/services/solicitudes/solicitudService";

type Opciones = {
    // true si el formulario no tiene datos: se completa sin preguntar
    estaVacio: () => boolean;
    // Vuelca en el formulario lo leído del documento
    onAplicar: (resultado: ResultadoExtraccion) => void;
};

// Lectura del documento de una solicitud (CU-07). Nunca pisa lo que el usuario ya
// escribió sin preguntarle, y si cancela la lectura el formulario queda como estaba
export default function useExtraccionSolicitud({ estaVacio, onAplicar }: Opciones) {
    const { logout } = useAuth();

    const [leyendo, setLeyendo] = useState(false);
    const [error, setError] = useState("");
    // Resultado que espera la confirmación para reemplazar los datos del formulario
    const [pendiente, setPendiente] = useState<ResultadoExtraccion | null>(null);
    // Lo que conviene revisar del último documento aplicado (null: nada que mostrar)
    const [avisos, setAvisos] = useState<Pick<ResultadoExtraccion, "errores" | "advertencias"> | null>(null);

    // Lectura en curso: permite cancelarla y descartar su respuesta
    const controllerRef = useRef<AbortController | null>(null);

    // Siempre las versiones del último render, sin repetir la lectura al cambiar
    const opcionesRef = useRef({ estaVacio, onAplicar, logout });
    useEffect(() => {
        opcionesRef.current = { estaVacio, onAplicar, logout };
    });

    const aplicar = useCallback((resultado: ResultadoExtraccion) => {
        opcionesRef.current.onAplicar(resultado);
        setAvisos({ errores: resultado.errores, advertencias: resultado.advertencias });
    }, []);

    const leer = useCallback(
        async (archivos: File[]) => {
            if (archivos.length === 0 || controllerRef.current) return;

            const problema = validarArchivos(archivos);
            if (problema) {
                setError(problema);
                return;
            }

            const controller = new AbortController();
            controllerRef.current = controller;
            setLeyendo(true);
            setError("");

            try {
                const extraccion = await extraerSolicitud(archivos, controller.signal);
                if (controller.signal.aborted) return;

                const resultado = desdeExtraccion(extraccion);
                // Se comprueba al terminar: el usuario pudo escribir mientras se leía
                if (opcionesRef.current.estaVacio()) {
                    aplicar(resultado);
                } else {
                    setPendiente(resultado);
                }
            } catch (err) {
                if (controller.signal.aborted) return;

                if (err instanceof SessionExpiredError) {
                    void opcionesRef.current.logout();
                    return;
                }

                setError(
                    err instanceof Error
                        ? err.message
                        : "No se pudo leer el documento. Por favor, intente nuevamente."
                );
            } finally {
                // Si se canceló, el estado ya se restableció al cancelar
                if (controllerRef.current === controller) {
                    controllerRef.current = null;
                    setLeyendo(false);
                }
            }
        },
        [aplicar]
    );

    const cancelar = useCallback(() => {
        controllerRef.current?.abort();
        controllerRef.current = null;
        setLeyendo(false);
    }, []);

    const confirmar = useCallback(() => {
        if (pendiente) aplicar(pendiente);
        setPendiente(null);
    }, [aplicar, pendiente]);

    const descartar = useCallback(() => setPendiente(null), []);
    const cerrarError = useCallback(() => setError(""), []);
    const cerrarAvisos = useCallback(() => setAvisos(null), []);

    // La página se oculta sin desmontarse (cacheComponents): al salir se cancela la
    // lectura y se descarta lo pendiente, igual que el resto del formulario
    useLayoutEffect(() => {
        return () => {
            controllerRef.current?.abort();
            controllerRef.current = null;
            setLeyendo(false);
            setError("");
            setPendiente(null);
            setAvisos(null);
        };
    }, []);

    return {
        leyendo,
        error,
        pendiente: pendiente !== null,
        avisos,
        leer,
        cancelar,
        confirmar,
        descartar,
        cerrarError,
        cerrarAvisos,
    };
}
