import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { ESTADOS_SOLICITUD } from "@/config/estados";
import { SOLICITUD_LIMITS } from "@/config/solicitudes";
import {
    datosEditables,
    guardarEdicion,
    type ErrorGuardado,
} from "@/lib/solicitudes/editarSolicitud";
import {
    EMPTY_ERRORS,
    EMPTY_FORM,
    emptyExpediente,
    isFormValid,
    optional,
    toNuevoExpediente,
    validateSolicitudForm,
    type ExpedienteField,
    type ExpedienteFormData,
    type FormErrors,
    type SolicitudField,
    type SolicitudFormData,
} from "@/lib/solicitudes/solicitudForm";
import {
    getSolicitudDetalle,
    SolicitudServiceError,
    updateEstadoSolicitud,
    updateSolicitud,
    type ExpedienteEditado,
    type SolicitudEditada,
} from "@/services/solicitudes/solicitudService";
import type { ExpedienteSolicitud, SolicitudDetalle } from "@/types/solicitud";

export type EditarSolicitudStatus =
    | "loading"
    | "ready"
    | "invalid"
    | "not-found"
    | "forbidden"
    | "error";

// "saved": se guardaron los cambios; "unchanged": no había nada para guardar;
// null: no se envió (datos inválidos) o el guardado falló
export type SaveResult = "saved" | "unchanged" | null;

function formatUbicacion(ubicacion: ExpedienteSolicitud["ubicacion"]) {
    return ubicacion
        ? `piso ${ubicacion.piso}, estantería ${ubicacion.nro_estanteria}, año ${ubicacion.anio}`
        : null;
}

function toFormData(solicitud: SolicitudDetalle): SolicitudFormData {
    return {
        id_tipo: solicitud.tipo.id_tipo,
        origen: solicitud.origen,
        observaciones: solicitud.observaciones ?? "",
    };
}

function toExpedienteForm(expediente: ExpedienteSolicitud): ExpedienteFormData {
    return {
        ...emptyExpediente(),
        id_expediente: expediente.id_expediente,
        ubicacion: formatUbicacion(expediente.ubicacion),
        iue: expediente.iue ?? "",
        ficha: expediente.ficha ?? "",
        nro_archivo: expediente.nro_archivo ?? "",
        id_juzgado: String(expediente.juzgado.id_juzgado),
        observaciones: expediente.observaciones ?? "",
    };
}

// Compara el formulario con la solicitud cargada y arma el PATCH con lo que cambió.
// Los expedientes se envían como lista completa si se agregó, quitó o modificó alguno;
// de los ya registrados solo se envían los datos que cambiaron.
function buildCambios(
    original: SolicitudDetalle,
    formData: SolicitudFormData,
    expedientes: ExpedienteFormData[]
): SolicitudEditada {
    const cambios: SolicitudEditada = {};

    if (formData.id_tipo !== original.tipo.id_tipo) {
        cambios.id_tipo = formData.id_tipo as number;
    }

    const origen = formData.origen.trim();
    if (origen !== original.origen) {
        cambios.origen = origen;
    }

    const observaciones = optional(formData.observaciones) ?? null;
    if (observaciones !== (original.observaciones ?? null)) {
        cambios.observaciones = observaciones;
    }

    const originales = new Map(
        original.expedientes.map((expediente) => [expediente.id_expediente, expediente])
    );
    let expedientesCambiaron = expedientes.length !== original.expedientes.length;

    const lista = expedientes.map((item) => {
        const anterior = item.id_expediente !== undefined
            ? originales.get(item.id_expediente)
            : undefined;

        if (item.id_expediente === undefined || !anterior) {
            expedientesCambiaron = true;
            return toNuevoExpediente(item);
        }

        const actual = toNuevoExpediente(item);
        const editado: ExpedienteEditado = {
            id_expediente: item.id_expediente,
            observaciones: actual.observaciones,
        };

        if ((actual.observaciones ?? null) !== (anterior.observaciones ?? null)) {
            expedientesCambiaron = true;
        }

        for (const campo of ["iue", "ficha", "nro_archivo"] as const) {
            const valor = actual[campo] ?? null;
            if (valor !== (anterior[campo] ?? null)) {
                editado[campo] = valor;
                expedientesCambiaron = true;
            }
        }

        if (actual.id_juzgado !== anterior.juzgado.id_juzgado) {
            editado.id_juzgado = actual.id_juzgado;
            expedientesCambiaron = true;
        }

        return editado;
    });

    if (expedientesCambiaron) {
        cambios.expedientes = lista;
    }

    return cambios;
}

export default function useEditarSolicitudForm(id: string) {
    const { logout } = useAuth();

    const [status, setStatus] = useState<EditarSolicitudStatus>("loading");
    const [loadError, setLoadError] = useState("");
    const [original, setOriginal] = useState<SolicitudDetalle | null>(null);
    const [formData, setFormData] = useState<SolicitudFormData>(EMPTY_FORM);
    const [expedientes, setExpedientes] = useState<ExpedienteFormData[]>([]);
    const [expandedKey, setExpandedKey] = useState<number | null>(null);
    // Estado elegido en el desplegable (CU-10, curso alternativo 2.1)
    const [idEstado, setIdEstado] = useState<number | null>(null);
    const [errors, setErrors] = useState<FormErrors>(EMPTY_ERRORS);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<ErrorGuardado | null>(null);

    // Las solicitudes cerradas solo permiten cambiar el estado; sus datos se
    // habilitan si en esta edición se elige un estado abierto (se reabren)
    const estadoElegido =
        ESTADOS_SOLICITUD.find((estado) => estado.id_estado === idEstado)?.nombre
        ?? original?.estado.nombre
        ?? "";
    const editables = original !== null && datosEditables(original.estado.nombre, estadoElegido);

    // Evita envíos duplicados por doble clic antes de que se re-renderice
    const submittingRef = useRef(false);

    const load = useCallback(
        async (signal?: { cancelled: boolean }) => {
            setStatus("loading");
            setLoadError("");

            try {
                const solicitud = await getSolicitudDetalle(id);
                if (signal?.cancelled) return;

                setOriginal(solicitud);
                setFormData(toFormData(solicitud));
                setExpedientes(solicitud.expedientes.map(toExpedienteForm));
                setIdEstado(solicitud.estado.id_estado);
                setExpandedKey(null);
                setErrors(EMPTY_ERRORS);
                setStatus("ready");
            } catch (err) {
                if (signal?.cancelled) return;

                const httpStatus = err instanceof SolicitudServiceError ? err.status : 0;

                setOriginal(null);
                setLoadError(
                    err instanceof Error ? err.message : "No se pudo obtener la solicitud."
                );

                if (httpStatus === 401) {
                    void logout();
                    return;
                }

                setStatus(
                    httpStatus === 400 ? "invalid"
                        : httpStatus === 403 ? "forbidden"
                            : httpStatus === 404 ? "not-found"
                                : "error"
                );
            }
        },
        [id, logout]
    );

    // Con cacheComponents la página no se desmonta al salir: se oculta y sus
    // efectos se limpian. Al volver a mostrarse el efecto se ejecuta de nuevo,
    // así que cada edición arranca con los datos actuales de la solicitud.
    useEffect(() => {
        const signal = { cancelled: false };
        // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos
        void load(signal);

        return () => {
            signal.cancelled = true;
        };
    }, [load]);

    // Al ocultarse la página se descarta lo editado, para no mostrar datos viejos al volver
    useLayoutEffect(() => {
        return () => {
            submittingRef.current = false;
            setStatus("loading");
            setIsSubmitting(false);
            setSubmitError(null);
            setErrors(EMPTY_ERRORS);
        };
    }, []);

    const handleChange = useCallback(
        (field: SolicitudField, value: string | number) => {
            setFormData((prev) => ({ ...prev, [field]: value }));
            setErrors((prev) => ({
                ...prev,
                solicitud: { ...prev.solicitud, [field]: undefined },
            }));
        },
        []
    );

    const handleExpedienteChange = useCallback(
        (key: number, field: ExpedienteField, value: string) => {
            setExpedientes((prev) =>
                prev.map((item) =>
                    item.key === key ? { ...item, [field]: value } : item
                )
            );
            setErrors((prev) => {
                const current = prev.expedientes[key];
                if (!current) return prev;

                return {
                    ...prev,
                    expedientes: {
                        ...prev.expedientes,
                        [key]: { ...current, [field]: undefined, identificador: undefined },
                    },
                };
            });
        },
        []
    );

    const addExpediente = useCallback(() => {
        if (expedientes.length >= SOLICITUD_LIMITS.MAX_EXPEDIENTES) return;

        const nuevo = emptyExpediente();

        setExpedientes((prev) => [...prev, nuevo]);
        setExpandedKey(nuevo.key);
        setErrors((prev) => ({
            ...prev,
            solicitud: { ...prev.solicitud, expedientes: undefined },
        }));
    }, [expedientes.length]);

    const toggleExpediente = useCallback((key: number, expanded: boolean) => {
        setExpandedKey(expanded ? key : null);
    }, []);

    // Quitar un expediente lo desvincula de la solicitud al guardar (no lo elimina)
    const removeExpediente = useCallback((key: number) => {
        setExpedientes((prev) => prev.filter((item) => item.key !== key));
        setExpandedKey((current) => (current === key ? null : current));
        setErrors((prev) => {
            const rest = { ...prev.expedientes };
            delete rest[key];
            return { ...prev, expedientes: rest };
        });
    }, []);

    const handleEstadoChange = useCallback((nuevo: number) => {
        setIdEstado(nuevo);
    }, []);

    const handleSubmit = async (): Promise<SaveResult> => {
        if (submittingRef.current || !original || idEstado === null) return null;

        // Si los datos no se pueden editar, no cambiaron: no hace falta validarlos
        let cambios: SolicitudEditada = {};
        if (editables) {
            const formErrors = validateSolicitudForm(formData, expedientes);
            setErrors(formErrors);

            if (!isFormValid(formErrors)) {
                // Despliega el primer expediente con errores para que se vean sus campos
                const firstInvalid = expedientes.find((item) => formErrors.expedientes[item.key]);
                if (firstInvalid) {
                    setExpandedKey(firstInvalid.key);
                }
                return null;
            }

            cambios = buildCambios(original, formData, expedientes);
        }

        const cambiaEstado = idEstado !== original.estado.id_estado;
        if (Object.keys(cambios).length === 0 && !cambiaEstado) {
            return "unchanged";
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        setSubmitError(null);

        const resultado = await guardarEdicion({
            idSolicitud: original.id_solicitud,
            estadoOriginal: original.estado.nombre,
            cambios,
            idEstado: cambiaEstado ? idEstado : undefined,
            acciones: { updateSolicitud, updateEstado: updateEstadoSolicitud },
        });

        // isSubmitting queda en true hasta que la página redirige al detalle
        if (resultado.ok) return "saved";

        // Se salió de la página mientras se guardaba
        if (!submittingRef.current) return null;

        submittingRef.current = false;
        setIsSubmitting(false);

        // Lo que llegó a guardarse pasa a ser el punto de partida: si se
        // reintenta, solo se envía lo que falta (y los expedientes nuevos ya
        // quedan con su id, para no volver a crearlos)
        if (resultado.datosGuardados) {
            const guardada = resultado.datosGuardados;
            setOriginal(guardada);
            setFormData(toFormData(guardada));
            setExpedientes(guardada.expedientes.map(toExpedienteForm));
            setExpandedKey(null);
        } else if (resultado.estadoGuardado) {
            const { estado, fecha_fin } = resultado.estadoGuardado;
            setOriginal((prev) => (prev ? { ...prev, estado, fecha_fin } : prev));
        }

        if (resultado.sessionExpired) {
            void logout();
            return null;
        }

        setSubmitError(resultado.error);
        return null;
    };

    const clearSubmitError = useCallback(() => setSubmitError(null), []);
    const reload = useCallback(() => load(), [load]);

    return {
        status,
        loadError,
        solicitud: original,
        formData,
        expedientes,
        expandedKey,
        idEstado,
        datosEditables: editables,
        errors,
        isSubmitting,
        submitError,
        handleChange,
        handleEstadoChange,
        handleExpedienteChange,
        addExpediente,
        toggleExpediente,
        removeExpediente,
        handleSubmit,
        clearSubmitError,
        reload,
    };
}
