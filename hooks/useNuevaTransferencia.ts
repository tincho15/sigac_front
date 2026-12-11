import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { ARCHIVO_EXTENSIONES, TRANSFERENCIA_LIMITS } from "@/config/transferencias";
import {
    actualizarFilas,
    agruparMensajes,
    aplicarErroresConfirmacion,
    corregirFila,
    describirGeneral,
    EMPTY_DATOS,
    emptyFila,
    toFilas,
    toNuevaTransferencia,
    validarDatos,
    validarFilas,
    type CampoExpediente,
    type DatosTransferencia,
    type ErroresDatos,
    type FilaExpediente,
} from "@/lib/transferencias/transferenciaForm";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import {
    createTransferencia,
    extraerTransferencia,
    TransferenciaServiceError,
} from "@/services/transferencias/transferenciaService";
import type {
    ExtraccionTransferencia,
    TransferenciaCreada,
} from "@/types/transferencia";
import type { JuzgadoResumen } from "@/types/juzgado";

// Qué se está esperando del backend
type Tarea = "leyendo" | "comprobando" | "guardando" | null;

const FECHA_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function validarArchivo(archivo: File) {
    const nombre = archivo.name.toLowerCase();
    if (!ARCHIVO_EXTENSIONES.some((extension) => nombre.endsWith(extension))) {
        return "El archivo debe ser un PDF o una planilla ODS.";
    }
    if (archivo.size > TRANSFERENCIA_LIMITS.ARCHIVO_MAX_MB * 1024 * 1024) {
        return `El archivo supera el tamaño máximo de ${TRANSFERENCIA_LIMITS.ARCHIVO_MAX_MB} MB.`;
    }
    return archivo.size === 0 ? "El archivo está vacío." : null;
}

// Carga de una transferencia (CU-15): leer el archivo, revisar lo leído y confirmar
export default function useNuevaTransferencia() {
    const { logout } = useAuth();

    const [archivo, setArchivo] = useState<File | null>(null);
    const [extraccion, setExtraccion] = useState<ExtraccionTransferencia | null>(null);
    const [juzgados, setJuzgados] = useState<JuzgadoResumen[]>([]);
    const [datos, setDatos] = useState<DatosTransferencia>(EMPTY_DATOS);
    const [filas, setFilas] = useState<FilaExpediente[]>([]);
    const [tarea, setTarea] = useState<Tarea>(null);
    const [errores, setErrores] = useState<string[]>([]);
    // Los datos que faltan se marcan recién al intentar confirmar
    const [intentoConfirmar, setIntentoConfirmar] = useState(false);
    const [errorJuzgado, setErrorJuzgado] = useState<string>();
    const [creada, setCreada] = useState<TransferenciaCreada | null>(null);

    // Evita envíos duplicados por doble clic antes de que se re-renderice
    const ocupadoRef = useRef(false);
    const creadaRef = useRef(false);

    const reiniciar = useCallback(() => {
        creadaRef.current = false;
        setArchivo(null);
        setExtraccion(null);
        setJuzgados([]);
        setDatos(EMPTY_DATOS);
        setFilas([]);
        setErrores([]);
        setIntentoConfirmar(false);
        setErrorJuzgado(undefined);
        setCreada(null);
    }, []);

    // Con cacheComponents la página se oculta al navegar y conserva su estado. A
    // diferencia del alta de solicitudes, acá conviene: revisar cientos de expedientes
    // lleva tiempo y no deben perderse por ir a otra página. Solo se limpia al salir
    // si la transferencia ya quedó registrada.
    useLayoutEffect(() => {
        return () => {
            if (creadaRef.current) reiniciar();
        };
    }, [reiniciar]);

    // Al recargar o cerrar la pestaña sí se pierde la revisión: el navegador avisa antes
    const enRevision = extraccion !== null && creada === null;
    useEffect(() => {
        if (!enRevision) return;

        const avisar = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", avisar);
        return () => window.removeEventListener("beforeunload", avisar);
    }, [enRevision]);

    const erroresFilas = useMemo(() => validarFilas(filas), [filas]);
    const erroresDatos = useMemo(() => validarDatos(datos, filas.length), [datos, filas.length]);

    const advertencias = useMemo(
        () => agruparMensajes(extraccion?.advertencias ?? []).generales.map(describirGeneral),
        [extraccion]
    );

    // Ejecuta una llamada al backend, de a una por vez. Devuelve true si salió bien
    const ejecutar = async (
        nombre: Exclude<Tarea, null>,
        accion: () => Promise<void>,
        alFallar: (errores: string[]) => void = setErrores
    ) => {
        if (ocupadoRef.current) return false;

        ocupadoRef.current = true;
        setTarea(nombre);
        setErrores([]);
        setErrorJuzgado(undefined);

        try {
            await accion();
            return true;
        } catch (error) {
            if (error instanceof SessionExpiredError) {
                reiniciar();
                void logout();
            } else {
                alFallar(
                    error instanceof TransferenciaServiceError
                        ? error.errores.map(describirGeneral)
                        : ["Ocurrió un error inesperado, vuelva a intentarlo."]
                );
            }
            return false;
        } finally {
            ocupadoRef.current = false;
            setTarea(null);
        }
    };

    const cargarArchivo = (nuevo: File) => {
        const problema = validarArchivo(nuevo);
        if (problema) {
            setErrores([problema]);
            return;
        }

        void ejecutar("leyendo", async () => {
            const resultado = await extraerTransferencia(nuevo);
            const { borrador } = resultado;
            const idJuzgado = borrador.id_juzgado ?? null;

            setArchivo(nuevo);
            setExtraccion(resultado);
            setJuzgados(
                idJuzgado === null
                    ? resultado.juzgados_sugeridos
                    : [
                          {
                              id_juzgado: idJuzgado,
                              numero: "",
                              nombre: resultado.juzgado_extraido ?? "",
                          },
                      ]
            );
            setDatos({
                id_juzgado: idJuzgado,
                usuario_receptor: borrador.usuario_receptor ?? "",
                fecha: FECHA_PATTERN.test(borrador.fecha ?? "") ? borrador.fecha! : "",
                observaciones: borrador.observaciones ?? "",
            });
            setFilas(toFilas(resultado));
            setIntentoConfirmar(false);
        });
    };

    // Vuelve a leer el archivo con el juzgado elegido: así el backend comprueba que exista
    // y reconoce los expedientes sin IUE ya registrados en él. Conserva las correcciones.
    // Hasta que se compruebe no queda ninguno elegido: no se confirma con el anterior.
    const elegirJuzgado = async (juzgado: JuzgadoResumen | null) => {
        if (!archivo || ocupadoRef.current) return false;

        setErrorJuzgado(undefined);
        setDatos((prev) => ({ ...prev, id_juzgado: null }));
        if (juzgado === null) return true;

        const { id_juzgado: idJuzgado } = juzgado;

        const comprobar = async () => {
            const resultado = await extraerTransferencia(archivo, idJuzgado);

            setExtraccion(resultado);
            setDatos((prev) => ({ ...prev, id_juzgado: idJuzgado }));
            setJuzgados((prev) =>
                prev.some((item) => item.id_juzgado === idJuzgado)
                    ? prev
                    : [...prev, juzgado]
            );
            setFilas((prev) => actualizarFilas(prev, resultado));
        };

        return ejecutar("comprobando", comprobar, (mensajes) =>
            setErrorJuzgado(mensajes.join(". "))
        );
    };

    const cambiarDato = useCallback(
        (campo: Exclude<keyof DatosTransferencia, "id_juzgado">, value: string) =>
            setDatos((prev) => ({ ...prev, [campo]: value })),
        []
    );

    const cambiarFila = useCallback(
        (key: number, campo: CampoExpediente, value: string) =>
            setFilas((prev) =>
                prev.map((fila) => (fila.key === key ? corregirFila(fila, campo, value) : fila))
            ),
        []
    );

    const agregarFila = useCallback(() => setFilas((prev) => [...prev, emptyFila()]), []);

    const quitarFila = useCallback(
        (key: number) => setFilas((prev) => prev.filter((fila) => fila.key !== key)),
        []
    );

    const confirmar = async () => {
        setIntentoConfirmar(true);

        const { id_juzgado } = datos;
        if (
            id_juzgado === null ||
            Object.keys(erroresDatos).length > 0 ||
            erroresFilas.size > 0
        ) {
            return false;
        }

        return ejecutar(
            "guardando",
            async () => {
                const resultado = await createTransferencia(
                    toNuevaTransferencia({ ...datos, id_juzgado }, filas)
                );
                creadaRef.current = true;
                setCreada(resultado);
            },
            (mensajes) => {
                const resultado = aplicarErroresConfirmacion(filas, mensajes);
                setFilas(resultado.filas);
                setErrores(
                    resultado.generales.length > 0
                        ? resultado.generales
                        : ["Corrija los expedientes marcados (puede filtrarlos con \"Ver solo los marcados\") y vuelva a confirmar."]
                );
            }
        );
    };

    const erroresVisibles: ErroresDatos = {
        ...(intentoConfirmar ? erroresDatos : {}),
        ...(errorJuzgado && { id_juzgado: errorJuzgado }),
    };
    // Resumen de lo que impide confirmar, para mostrarlo junto al botón
    const faltantes = intentoConfirmar
        ? [
              ...Object.values(erroresVisibles),
              ...(erroresFilas.size > 0
                  ? [`Expedientes con datos por corregir: ${erroresFilas.size}`]
                  : []),
          ]
        : [];

    return {
        archivo,
        extraccion,
        juzgados,
        datos,
        filas,
        erroresFilas,
        erroresDatos: erroresVisibles,
        faltantes,
        advertencias,
        errores,
        tarea,
        creada,
        cargarArchivo,
        elegirJuzgado,
        cambiarDato,
        cambiarFila,
        agregarFila,
        quitarFila,
        confirmar,
        reiniciar,
        limpiarErrores: useCallback(() => setErrores([]), []),
    };
}
