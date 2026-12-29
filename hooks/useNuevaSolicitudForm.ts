import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { SOLICITUD_LIMITS } from "@/config/solicitudes";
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
    aplicarJuzgado,
    formularioVacio,
    juzgadosPorElegir,
    sinDudoso,
    type JuzgadoSinIdentificar,
    type ResultadoExtraccion,
} from "@/lib/solicitudes/extraccion";
import {
    createSolicitud,
    SessionExpiredError,
    type ExpedienteRegistrado,
    type NuevoExpediente,
} from "@/services/solicitudes/solicitudService";
import type { DocumentoExtraido } from "@/types/solicitud";

// Los expedientes reconocidos al leer el documento se vinculan por su id
function toExpedienteAlta(
    expediente: ExpedienteFormData
): NuevoExpediente | ExpedienteRegistrado {
    if (expediente.id_registrado === undefined) {
        return toNuevoExpediente(expediente);
    }

    return {
        id_expediente: expediente.id_registrado,
        observaciones: optional(expediente.observaciones),
    };
}

export default function useNuevaSolicitudForm() {
    const { logout } = useAuth();

    const [formData, setFormData] = useState<SolicitudFormData>(EMPTY_FORM);
    const [expedientes, setExpedientes] = useState<ExpedienteFormData[]>(() => [
        emptyExpediente(),
    ]);
    // Expediente desplegado en el acordeón (uno a la vez, para que la página
    // no crezca aunque la solicitud tenga muchos expedientes)
    const [expandedKey, setExpandedKey] = useState<number | null>(
        () => expedientes[0]?.key ?? null
    );
    const [errors, setErrors] = useState<FormErrors>(EMPTY_ERRORS);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");
    // Documento del que se cargaron los datos, si se usó (CU-07)
    const [documento, setDocumento] = useState<DocumentoExtraido | null>(null);
    // Juzgados del documento que no se identificaron, para elegirlos de una vez
    const [juzgadosSinIdentificar, setJuzgadosSinIdentificar] = useState<JuzgadoSinIdentificar[]>([]);

    // Evita envíos duplicados por doble clic antes de que se re-renderice
    const submittingRef = useRef(false);

    // Con cacheComponents, Next.js no desmonta la página al navegar: la oculta
    // con <Activity> y conserva su estado. Cada alta de solicitud debe empezar
    // de cero (tras guardar, cancelar o salir por el menú), así que se vacía el
    // formulario cuando la página se oculta. useLayoutEffect hace que se limpie
    // antes de ocultarse, sin mostrar datos viejos al volver.
    useLayoutEffect(() => {
        return () => {
            const inicial = emptyExpediente();

            submittingRef.current = false;
            setFormData(EMPTY_FORM);
            setExpedientes([inicial]);
            setExpandedKey(inicial.key);
            setErrors(EMPTY_ERRORS);
            setIsSubmitting(false);
            setSubmitError("");
            setDocumento(null);
            setJuzgadosSinIdentificar([]);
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
                prev.map((item) => {
                    if (item.key !== key) return item;

                    // Al corregir un dato leído con dudas, deja de marcarse
                    const actualizado = { ...sinDudoso(item, field), [field]: value };
                    // Si se corrige un identificador o el juzgado de uno reconocido, ya
                    // no se sabe si es el mismo: se envía por sus datos y el backend lo busca
                    if (field !== "observaciones") {
                        delete actualizado.id_registrado;
                    }
                    return actualizado;
                })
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

    // Agrega un expediente vacío y lo despliega, plegando el que estaba abierto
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

    const removeExpediente = useCallback((key: number) => {
        setExpedientes((prev) => prev.filter((item) => item.key !== key));
        setExpandedKey((current) => (current === key ? null : current));
        setErrors((prev) => {
            const rest = { ...prev.expedientes };
            delete rest[key];
            return { ...prev, expedientes: rest };
        });
    }, []);

    // Vuelca en el formulario lo leído del documento de la solicitud
    const cargarExtraccion = useCallback((resultado: ResultadoExtraccion) => {
        setFormData(resultado.formData);
        setExpedientes(resultado.expedientes);
        setExpandedKey(resultado.expedientes[0]?.key ?? null);
        setErrors(EMPTY_ERRORS);
        setDocumento(resultado.documento);
        setJuzgadosSinIdentificar(resultado.juzgadosSinIdentificar);
    }, []);

    // El usuario revisó un dato leído con dudas y es correcto
    const confirmarLectura = useCallback((key: number, field: ExpedienteField) => {
        setExpedientes((prev) =>
            prev.map((item) => (item.key === key ? sinDudoso(item, field) : item))
        );
    }, []);

    // Completa el juzgado elegido en todos los expedientes de ese juzgado sin uno
    const elegirJuzgado = useCallback(
        (texto: string | null, idJuzgado: number) => {
            const actualizados = aplicarJuzgado(expedientes, texto, idJuzgado);
            const keys = new Set(
                actualizados.filter((item, i) => item !== expedientes[i]).map((item) => item.key)
            );

            setExpedientes(actualizados);
            // Ya tienen juzgado: se quita su error de "campo obligatorio"
            setErrors((errores) => ({
                ...errores,
                expedientes: Object.fromEntries(
                    Object.entries(errores.expedientes).map(([key, itemErrors]) => [
                        key,
                        keys.has(Number(key)) ? { ...itemErrors, id_juzgado: undefined } : itemErrors,
                    ])
                ),
            }));
        },
        [expedientes]
    );

    const estaVacio = () => formularioVacio(formData, expedientes);

    const validateForm = () => {
        const formErrors = validateSolicitudForm(formData, expedientes);
        const expedienteErrors = formErrors.expedientes;

        setErrors(formErrors);

        // Despliega el primer expediente con errores para que se vean sus campos
        const firstInvalid = expedientes.find((item) => expedienteErrors[item.key]);
        if (firstInvalid) {
            setExpandedKey(firstInvalid.key);
        }

        return isFormValid(formErrors);
    };

    // Devuelve true si la solicitud se registró correctamente
    const handleSubmit = async () => {
        if (submittingRef.current || !validateForm()) return false;

        submittingRef.current = true;
        setIsSubmitting(true);
        setSubmitError("");

        try {
            await createSolicitud({
                id_tipo: formData.id_tipo as number,
                origen: formData.origen.trim(),
                observaciones: optional(formData.observaciones),
                expedientes: expedientes.map(toExpedienteAlta),
                ...(documento && { documento }),
            });

            // isSubmitting queda en true: el spinner sigue visible hasta
            // que la página redirige al listado
            return true;
        } catch (error) {
            // El formulario se vació mientras se guardaba (se salió de la
            // página): el error ya no corresponde a lo que se va a mostrar
            if (!submittingRef.current) return false;

            submittingRef.current = false;
            setIsSubmitting(false);

            if (error instanceof SessionExpiredError) {
                void logout();
                return false;
            }

            setSubmitError(
                error instanceof Error
                    ? error.message
                    : "Ocurrió un error al registrar la solicitud."
            );

            return false;
        }
    };

    const clearSubmitError = useCallback(() => setSubmitError(""), []);

    return {
        formData,
        expedientes,
        expandedKey,
        errors,
        isSubmitting,
        submitError,
        handleChange,
        handleExpedienteChange,
        addExpediente,
        toggleExpediente,
        removeExpediente,
        handleSubmit,
        clearSubmitError,
        cargarExtraccion,
        estaVacio,
        confirmarLectura,
        elegirJuzgado,
        juzgadosPorElegir: juzgadosPorElegir(juzgadosSinIdentificar, expedientes),
    };
}
