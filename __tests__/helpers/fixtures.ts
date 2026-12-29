import type { AuthUser } from "@/components/auth/AuthContext";
import type { Solicitud } from "@/services/solicitudes/solicitudService";
import type { ExpedienteListItem } from "@/types/expediente";
import type { ExtraccionSolicitud, SolicitudDetalle } from "@/types/solicitud";
import type { Testigo } from "@/types/testigo";
import type { ExtraccionTransferencia, TransferenciaListItem } from "@/types/transferencia";

export function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
    return {
        id_usuario: 1,
        nombre: "Ana Pérez",
        email: "ana@example.com",
        debe_cambiar_password: false,
        debe_activar_2fa: false,
        rol: { id_rol: 1, nombre: "Administrador" },
        ...overrides,
    };
}

export function makeSolicitud(overrides: Partial<Solicitud> = {}): Solicitud {
    return {
        id_solicitud: 1,
        fecha_inicio: "2026-01-15T10:00:00.000Z",
        fecha_fin: null,
        origen: "Juzgado Civil",
        tipo: { id_tipo: 1, nombre: "Archivo" },
        estado: { id_estado: 1, nombre: "Pendiente" },
        cantidad_expedientes: 2,
        asignado: null,
        ...overrides,
    };
}

export function makeDetalle(overrides: Partial<SolicitudDetalle> = {}): SolicitudDetalle {
    return {
        id_solicitud: 7,
        fecha_inicio: "2026-01-15T10:00:00.000Z",
        fecha_fin: null,
        origen: "Juzgado Civil",
        observaciones: "Urgente",
        tipo: { id_tipo: 1, nombre: "Archivo" },
        estado: { id_estado: 2, nombre: "En Proceso" },
        usuario: { id_usuario: 1, nombre: "Ana Pérez", email: "ana@example.com" },
        email: {
            id_email: 3,
            remitente: "juzgado@example.com",
            asunto: "Pedido de expediente",
            fecha_recepcion: "2026-01-14T09:00:00.000Z",
        },
        asignacion: {
            id_asignacion: 4,
            fecha_asignacion: "2026-01-16T09:00:00.000Z",
            asignado: { id_usuario: 2, nombre: "Bruno Díaz", email: "bruno@example.com" },
            asignador: { id_usuario: 1, nombre: "Ana Pérez", email: "ana@example.com" },
        },
        expedientes: [
            {
                id_expediente: 10,
                iue: "2-12345/2024",
                ficha: "F-1",
                nro_archivo: "100/2020",
                juzgado: { id_juzgado: 5, numero: "5", nombre: "Juzgado Letrado" },
                ubicacion: {
                    id_ubicacion: 1,
                    localizacion: "SS.7.83",
                    anio: 2020,
                    materia: "Civil",
                    observaciones: null,
                },
                observaciones: "Obs exp",
            },
        ],
        documentos: [
            {
                id_documento: 1,
                tipo_documento: "Oficio",
                datos_extraidos: "texto",
                confianza_ocr: "0.95",
                fecha_procesamiento: "2026-01-14T10:00:00.000Z",
            },
        ],
        historial: [
            {
                id_historial: 1,
                fecha: "2026-01-15T10:00:00.000Z",
                accion: "Creación",
                detalle: "Solicitud creada",
                usuario: { id_usuario: 1, nombre: "Ana Pérez", email: "ana@example.com" },
            },
        ],
        ...overrides,
    };
}

export function makeExtraccion(overrides: Partial<ExtraccionTransferencia> = {}): ExtraccionTransferencia {
    return {
        metodo: "ods",
        borrador: {
            id_juzgado: 4,
            usuario_receptor: "Ana Pérez",
            fecha: "2024-05-10",
            observaciones: "Caja 1",
            expedientes: [{ iue: "2-1/2020" }, { ficha: "F-2", nro_archivo: "20/2021" }],
        },
        juzgado_extraido: "Juzgado Civil",
        departamento_extraido: "Montevideo",
        juzgados_sugeridos: [],
        expedientes: [{ id_expediente: null }, { id_expediente: null }],
        errores: [],
        advertencias: [],
        ...overrides,
    };
}

export function makeTestigo(overrides: Partial<Testigo> = {}): Testigo {
    return {
        expediente: { id_expediente: 10, iue: "2-12345/2024", ficha: "F-1", nro_archivo: "100/2020" },
        juzgado: { id_juzgado: 5, numero: "5", nombre: "Juzgado Letrado" },
        anio_archivo: 2020,
        ubicaciones: [
            {
                id_ubicacion: 1,
                localizacion: "SS.7.83",
                sector: "SubSuelo",
                anio: 2020,
                materia: "Civil",
                observaciones: null,
            },
        ],
        solicitud: {
            id_solicitud: 7,
            tipo: { id_tipo: 2, nombre: "Desarchivo" },
            origen: "Juzgado Civil",
            fecha_inicio: "2026-01-15T10:00:00.000Z",
        },
        generado_por: { id_usuario: 1, nombre: "Ana Pérez" },
        fecha_generacion: "2026-01-20T10:00:00.000Z",
        ...overrides,
    };
}

export function makeExpedienteListItem(overrides: Partial<ExpedienteListItem> = {}): ExpedienteListItem {
    return {
        id_expediente: 1,
        iue: "2-12345/2024",
        ficha: "F-1",
        nro_archivo: "100/2020",
        juzgado: { id_juzgado: 4, numero: "1", nombre: "Juzgado Civil" },
        ...overrides,
    };
}

export function makeTransferenciaListItem(
    overrides: Partial<TransferenciaListItem> = {}
): TransferenciaListItem {
    return {
        id_transferencia: 1,
        fecha: "2024-05-10T15:00:00.000Z",
        usuario_receptor: "Bruno Díaz",
        juzgado: { id_juzgado: 4, numero: "1", nombre: "Juzgado Civil" },
        registrada_por: { id_usuario: 1, nombre: "Ana Pérez" },
        cantidad_expedientes: 3,
        ...overrides,
    };
}

export function makeExtraccionSolicitud(
    overrides: Partial<ExtraccionSolicitud> = {}
): ExtraccionSolicitud {
    return {
        metodo: "ocr",
        borrador: {
            id_tipo: 2,
            origen: "Juzgado Civil",
            observaciones: "Urgente",
            expedientes: [
                { id_expediente: 8, observaciones: "Caja 3" },
                { iue: "2-1/2020", id_juzgado: 4 },
            ],
        },
        documento: {
            tipo_documento: "Solicitud de desarchivo",
            datos_extraidos: "{}",
            confianza_ocr: "0.91",
        },
        fecha_extraida: "2026-12-01",
        juzgado_extraido: "Juzgado Civil",
        departamento_extraido: "Montevideo",
        juzgados: [{ texto: "Juzgado Civil", id_juzgado: 4, cantidad_expedientes: 2, sugeridos: [] }],
        expedientes: [
            {
                id_expediente: 8,
                iue: "2-55/2019",
                ficha: "F-8",
                nro_archivo: null,
                juzgado: "Juzgado Civil",
                id_juzgado: 4,
                observaciones: null,
                confianza: { iue: 0.95 },
            },
            {
                id_expediente: null,
                iue: "2-1/2020",
                ficha: null,
                nro_archivo: null,
                juzgado: "Juzgado Civil",
                id_juzgado: 4,
                observaciones: null,
                confianza: { iue: 0.6 },
            },
        ],
        errores: [],
        advertencias: [
            "expedientes[1].iue: lectura dudosa (confianza 60%), verifíquela",
            "1 de 2 expedientes no figuran como registrados; se registrarán al confirmar",
        ],
        ...overrides,
    };
}
