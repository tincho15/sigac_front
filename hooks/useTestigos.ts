import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { getTestigos, SolicitudServiceError } from "@/services/solicitudes/solicitudService";
import type {
    Testigo,
    TestigoCampo,
    TestigoEditable,
    UbicacionCampo,
    UbicacionEditable,
} from "@/types/testigo";

export type TestigosStatus =
    | "loading"
    | "ready"
    | "invalid"
    | "not-found"
    | "forbidden"
    // La solicitud no está En Proceso (409)
    | "not-in-process"
    | "error";

const fechaFormatter = new Intl.DateTimeFormat("es-UY", { dateStyle: "short" });

const formatFecha = (value: string, formatter: Intl.DateTimeFormat) => {
    const fecha = new Date(value);
    return Number.isNaN(fecha.getTime()) ? "" : formatter.format(fecha);
};

// Pasa el testigo generado a texto editable: lo que se ve es lo que se imprime
function toEditable(testigo: Testigo): TestigoEditable {
    return {
        key: testigo.expediente.id_expediente,
        iue: testigo.expediente.iue ?? "",
        ficha: testigo.expediente.ficha ?? "",
        nro_archivo: testigo.expediente.nro_archivo ?? "",
        juzgado: `${testigo.juzgado.numero} - ${testigo.juzgado.nombre}`,
        ubicaciones: testigo.ubicaciones.map((ubicacion) => ({
            key: `u-${ubicacion.id_ubicacion}`,
            localizacion: ubicacion.localizacion ?? "",
            sector: ubicacion.sector ?? "",
            materia: ubicacion.materia ?? "",
            observaciones: ubicacion.observaciones ?? "",
        })),
        nro_solicitud: String(testigo.solicitud.id_solicitud),
        tipo: testigo.solicitud.tipo.nombre,
        origen: testigo.solicitud.origen,
        fecha_solicitud: formatFecha(testigo.solicitud.fecha_inicio, fechaFormatter),
        generado_por: testigo.generado_por.nombre,
        fecha_generacion: formatFecha(testigo.fecha_generacion, fechaFormatter),
        observaciones: "",
    };
}

export default function useTestigos(id: string) {
    const { logout } = useAuth();
    const [testigos, setTestigos] = useState<TestigoEditable[]>([]);
    const [status, setStatus] = useState<TestigosStatus>("loading");
    const [error, setError] = useState("");

    // Testigos tal como los generó el backend, para poder deshacer las correcciones
    const [generados, setGenerados] = useState<TestigoEditable[]>([]);
    const nextKey = useRef(0);

    const load = useCallback(
        async (signal?: { cancelled: boolean }) => {
            setStatus("loading");
            setError("");

            try {
                const data = (await getTestigos(id)).map(toEditable);
                if (signal?.cancelled) return;

                setGenerados(data);
                setTestigos(data);
                setStatus("ready");
            } catch (err) {
                if (signal?.cancelled) return;

                const httpStatus = err instanceof SolicitudServiceError ? err.status : 0;

                setTestigos([]);
                setError(err instanceof Error ? err.message : "No se pudieron generar los testigos.");

                // Sesión rechazada: el AuthContext pasa a "unauthenticated"
                // y el layout privado redirige a /login
                if (httpStatus === 401) {
                    void logout();
                    return;
                }

                setStatus(
                    httpStatus === 400 ? "invalid"
                        : httpStatus === 403 ? "forbidden"
                            : httpStatus === 404 ? "not-found"
                                : httpStatus === 409 ? "not-in-process"
                                    : "error"
                );
            }
        },
        [id, logout]
    );

    useEffect(() => {
        const signal = { cancelled: false };
        // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos
        void load(signal);

        return () => {
            signal.cancelled = true;
        };
    }, [load]);

    const reload = useCallback(() => load(), [load]);

    const updateTestigo = (key: number, change: (testigo: TestigoEditable) => TestigoEditable) =>
        setTestigos((prev) => prev.map((testigo) => (testigo.key === key ? change(testigo) : testigo)));

    const changeCampo = (key: number, campo: TestigoCampo, value: string) =>
        updateTestigo(key, (testigo) => ({ ...testigo, [campo]: value }));

    const changeUbicacion = (key: number, ubicacionKey: string, campo: UbicacionCampo, value: string) =>
        updateTestigo(key, (testigo) => ({
            ...testigo,
            ubicaciones: testigo.ubicaciones.map((ubicacion) =>
                ubicacion.key === ubicacionKey ? { ...ubicacion, [campo]: value } : ubicacion
            ),
        }));

    const addUbicacion = (key: number) => {
        const nueva: UbicacionEditable = {
            key: `n-${nextKey.current++}`,
            localizacion: "",
            sector: "",
            materia: "",
            observaciones: "",
        };

        updateTestigo(key, (testigo) => ({
            ...testigo,
            ubicaciones: [...testigo.ubicaciones, nueva],
        }));
    };

    const removeUbicacion = (key: number, ubicacionKey: string) =>
        updateTestigo(key, (testigo) => ({
            ...testigo,
            ubicaciones: testigo.ubicaciones.filter((ubicacion) => ubicacion.key !== ubicacionKey),
        }));

    // Descarta las correcciones de un testigo y vuelve a los datos generados
    const resetTestigo = (key: number) => {
        const original = generados.find((testigo) => testigo.key === key);
        if (original) updateTestigo(key, () => original);
    };

    const isModified = (testigo: TestigoEditable) =>
        generados.find((original) => original.key === testigo.key) !== testigo;

    return {
        testigos,
        status,
        error,
        reload,
        changeCampo,
        changeUbicacion,
        addUbicacion,
        removeUbicacion,
        resetTestigo,
        isModified,
    };
}
