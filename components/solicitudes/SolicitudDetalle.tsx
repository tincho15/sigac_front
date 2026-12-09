"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Divider,
    Paper,
    Snackbar,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";
import { useAuth } from "@/components/auth/AuthContext";
import AsignarSolicitudDialog from "@/components/solicitudes/AsignarSolicitudDialog";
import EstadoChip from "@/components/solicitudes/EstadoChip";
import { ROLES } from "@/config/roles";
import useSolicitudDetalle from "@/hooks/useSolicitudDetalle";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import {
    editSolicitudPath,
    ESTADO_TESTIGOS,
    ESTADOS_FINALES,
    testigosSolicitudPath,
} from "@/config/solicitudes";
import type { SolicitudDetalle as Solicitud, UsuarioResumen } from "@/types/solicitud";

const dateFormatter = new Intl.DateTimeFormat("es-UY", {
    dateStyle: "short",
    timeStyle: "short",
});

const formatDate = (value: string | null | undefined) =>
    value ? dateFormatter.format(new Date(value)) : "—";

const formatUsuario = (usuario: UsuarioResumen | null | undefined) =>
    usuario ? usuario.nombre : "—";

const orDash = (value: string | null | undefined) => (value?.trim() ? value : "—");

export default function SolicitudDetalle() {
    // useParams en lugar de leer params en la página: con cacheComponents,
    // acceder a params en el servidor fuera de <Suspense> bloquea el prerender
    const { id } = useParams<{ id: string }>();
    const { solicitud, status, error, reload, refresh } = useSolicitudDetalle(id);
    const { user } = useAuth();
    const canAssign = user?.rol.nombre === ROLES.ADMINISTRADOR;

    // La edición redirige acá con ?guardado=1 después de guardar los cambios
    const router = useRouter();
    const pathname = usePathname();
    const guardado = useSearchParams().get("guardado") === "1";
    const closeGuardado = () => router.replace(pathname);

    return (
        <Box sx={{ maxWidth: 1100, mx: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
            <Box>
                <Button
                    component={Link}
                    href="/solicitudes"
                    startIcon={<ArrowBackIcon />}
                    sx={{ mb: 1 }}
                >
                    Volver a solicitudes
                </Button>
            </Box>

            {status === "loading" && (
                <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                    <CircularProgress />
                </Box>
            )}

            {status === "invalid" && (
                <Alert severity="warning">El identificador de la solicitud no es válido.</Alert>
            )}

            {status === "not-found" && (
                <Alert severity="info">La solicitud #{id} no existe.</Alert>
            )}

            {status === "forbidden" && (
                <Alert severity="warning">
                    No tenés permisos para ver esta solicitud. Solo podés ver las solicitudes que tenés asignadas.
                </Alert>
            )}

            {status === "error" && (
                <Alert
                    severity="error"
                    action={<Button color="inherit" size="small" onClick={() => void reload()}>Reintentar</Button>}
                >
                    {error || "No se pudo obtener la solicitud."}
                </Alert>
            )}

            {status === "success" && solicitud && (
                <DetalleContenido
                    solicitud={solicitud}
                    canAssign={canAssign}
                    onAssigned={refresh}
                />
            )}

            <Snackbar
                open={guardado}
                autoHideDuration={5000}
                onClose={(_, reason) => {
                    if (reason !== "clickaway") closeGuardado();
                }}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity="success" variant="filled" onClose={closeGuardado}>
                    Cambios guardados
                </Alert>
            </Snackbar>
        </Box>
    );
}

type DetalleContenidoProps = {
    solicitud: Solicitud;
    canAssign: boolean;
    onAssigned: () => Promise<void>;
};

function DetalleContenido({ solicitud, canAssign, onAssigned }: DetalleContenidoProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [feedback, setFeedback] = useState("");

    const asignado = solicitud.asignacion?.asignado ?? null;

    // Los testigos (uno por expediente) solo se generan con la solicitud En Proceso
    const testigosBloqueo =
        solicitud.estado.nombre !== ESTADO_TESTIGOS
            ? "Solo se pueden generar testigos de una solicitud En Proceso"
            : solicitud.expedientes.length === 0
                ? "La solicitud no tiene expedientes"
                : "";

    return (
        <>
            {/* Encabezado */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                <Typography variant="h5" component="h1" sx={{ fontWeight: 700, color: "primary.main" }}>
                    Solicitud #{solicitud.id_solicitud}
                </Typography>
                <EstadoChip nombre={solicitud.estado.nombre} size="medium" />

                <Box sx={{ ml: "auto", display: "flex", gap: 1.5, flexWrap: "wrap" }}>
                    {/* El span permite mostrar el tooltip con el botón deshabilitado */}
                    <Tooltip title={testigosBloqueo}>
                        <span>
                            <Button
                                component={Link}
                                href={testigosSolicitudPath(solicitud.id_solicitud)}
                                variant="outlined"
                                startIcon={<DescriptionOutlinedIcon />}
                                disabled={testigosBloqueo !== ""}
                                sx={{ borderRadius: 3 }}
                            >
                                Generar testigos
                            </Button>
                        </span>
                    </Tooltip>

                    {/* Las solicitudes finalizadas o canceladas no se editan (CU-11) */}
                    {!ESTADOS_FINALES.includes(solicitud.estado.nombre) && (
                        <Button
                            component={Link}
                            href={editSolicitudPath(solicitud.id_solicitud)}
                            variant="contained"
                            startIcon={<EditRoundedIcon />}
                            sx={{ borderRadius: 3, boxShadow: "none" }}
                        >
                            Editar
                        </Button>
                    )}
                </Box>
            </Box>

            {/* Datos generales + asignación */}
            <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" } }}>
                <Section title="Datos generales">
                    <InfoGrid>
                        <InfoItem label="Tipo" value={solicitud.tipo.nombre} />
                        <InfoItem label="Origen" value={solicitud.origen} />
                        <InfoItem label="Fecha de inicio" value={formatDate(solicitud.fecha_inicio)} />
                        <InfoItem
                            label="Fecha de finalización"
                            value={solicitud.fecha_fin ? formatDate(solicitud.fecha_fin) : "En curso"}
                        />
                        <InfoItem label="Creada por" value={formatUsuario(solicitud.usuario)} />
                    </InfoGrid>

                    {solicitud.email && (
                        <>
                            <Divider sx={{ my: 2 }} />
                            <Typography variant="subtitle2" sx={{ mb: 1.5 }}>Correo recibido</Typography>
                            <InfoGrid>
                                <InfoItem label="Remitente" value={solicitud.email.remitente} />
                                <InfoItem label="Recibido" value={formatDate(solicitud.email.fecha_recepcion)} />
                                <InfoItem label="Asunto" value={orDash(solicitud.email.asunto)} fullWidth />
                            </InfoGrid>
                        </>
                    )}

                    <Divider sx={{ my: 2 }} />
                    <InfoItem label="Observaciones" value={orDash(solicitud.observaciones)} multiline />
                </Section>

                <Section
                    title="Asignación"
                    action={canAssign && (
                        <Button
                            size="small"
                            variant={solicitud.asignacion ? "outlined" : "contained"}
                            startIcon={<AssignmentIndOutlinedIcon />}
                            onClick={() => setDialogOpen(true)}
                            sx={{ borderRadius: 3, boxShadow: "none" }}
                        >
                            {solicitud.asignacion ? "Reasignar" : "Asignar"}
                        </Button>
                    )}
                >
                    {solicitud.asignacion ? (
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                            <InfoItem label="Asignada a" value={formatUsuario(solicitud.asignacion.asignado)} />
                            <InfoItem label="Asignada por" value={formatUsuario(solicitud.asignacion.asignador)} />
                            <InfoItem label="Fecha de asignación" value={formatDate(solicitud.asignacion.fecha_asignacion)} />
                        </Box>
                    ) : (
                        <EmptyText>La solicitud no tiene un responsable asignado.</EmptyText>
                    )}
                </Section>
            </Box>

            {dialogOpen && (
                <AsignarSolicitudDialog
                    idSolicitud={solicitud.id_solicitud}
                    asignadoActual={asignado && { id_usuario: asignado.id_usuario, nombre: asignado.nombre }}
                    onClose={() => setDialogOpen(false)}
                    onAssigned={(asignacion) => {
                        setDialogOpen(false);
                        setFeedback(`Solicitud asignada a ${asignacion.asignado.nombre}.`);
                        void onAssigned();
                    }}
                />
            )}

            <Snackbar
                open={feedback !== ""}
                autoHideDuration={4000}
                onClose={() => setFeedback("")}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity="success" variant="filled" onClose={() => setFeedback("")}>
                    {feedback}
                </Alert>
            </Snackbar>

            {/* Expedientes */}
            <Section title={`Expedientes (${solicitud.expedientes.length})`}>
                {solicitud.expedientes.length === 0 ? (
                    <EmptyText>No hay expedientes asociados.</EmptyText>
                ) : (
                    <TableContainer>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>IUE</TableCell>
                                    <TableCell>Ficha</TableCell>
                                    <TableCell>Nº archivo</TableCell>
                                    <TableCell>Juzgado</TableCell>
                                    <TableCell>Ubicación</TableCell>
                                    <TableCell>Observaciones</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {solicitud.expedientes.map((exp) => (
                                    <TableRow key={exp.id_expediente}>
                                        <TableCell>{orDash(exp.iue)}</TableCell>
                                        <TableCell>{orDash(exp.ficha)}</TableCell>
                                        <TableCell>{orDash(exp.nro_archivo)}</TableCell>
                                        <TableCell>{exp.juzgado.numero} - {exp.juzgado.nombre}</TableCell>
                                        <TableCell>
                                            {exp.ubicacion
                                                ? `${exp.ubicacion.localizacion ?? "Sin localización"} · ${exp.ubicacion.anio}`
                                                : "—"}
                                        </TableCell>
                                        <TableCell sx={{ whiteSpace: "pre-wrap", maxWidth: 320 }}>
                                            {orDash(exp.observaciones)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Section>

            {/* Documentos */}
            <Section title={`Documentos (${solicitud.documentos.length})`}>
                {solicitud.documentos.length === 0 ? (
                    <EmptyText>No hay documentos procesados.</EmptyText>
                ) : (
                    <TableContainer>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Tipo</TableCell>
                                    <TableCell>Confianza OCR</TableCell>
                                    <TableCell>Procesado</TableCell>
                                    <TableCell>Datos extraídos</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {solicitud.documentos.map((doc) => (
                                    <TableRow key={doc.id_documento}>
                                        <TableCell>{doc.tipo_documento}</TableCell>
                                        <TableCell>{orDash(doc.confianza_ocr)}</TableCell>
                                        <TableCell>{formatDate(doc.fecha_procesamiento)}</TableCell>
                                        <TableCell sx={{ whiteSpace: "pre-wrap", maxWidth: 420 }}>
                                            {orDash(doc.datos_extraidos)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Section>

            {/* Historial */}
            <Section title="Historial">
                {solicitud.historial.length === 0 ? (
                    <EmptyText>No hay movimientos registrados.</EmptyText>
                ) : (
                    <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
                        {solicitud.historial.map((h, index) => (
                            <Box
                                component="li"
                                key={h.id_historial}
                                sx={{
                                    py: 1.5,
                                    borderTop: index === 0 ? "none" : "1px solid",
                                    borderColor: "divider",
                                }}
                            >
                                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
                                    <Typography sx={{ fontWeight: 600 }}>{h.accion}</Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        {formatDate(h.fecha)} · {formatUsuario(h.usuario)}
                                    </Typography>
                                </Box>
                                {h.detalle && (
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, whiteSpace: "pre-wrap" }}>
                                        {h.detalle}
                                    </Typography>
                                )}
                            </Box>
                        ))}
                    </Box>
                )}
            </Section>
        </>
    );
}

type SectionProps = {
    title: string;
    action?: ReactNode;
    children: ReactNode;
};

function Section({ title, action, children }: SectionProps) {
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 2 }}>
                <Typography variant="h6" component="h2" sx={{ fontSize: "1rem", fontWeight: 700 }}>
                    {title}
                </Typography>
                {action}
            </Box>
            {children}
        </Paper>
    );
}

function InfoGrid({ children }: { children: ReactNode }) {
    return (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            {children}
        </Box>
    );
}

type InfoItemProps = {
    label: string;
    value: string;
    fullWidth?: boolean;
    multiline?: boolean;
};

function InfoItem({ label, value, fullWidth, multiline }: InfoItemProps) {
    return (
        <Box sx={fullWidth ? { gridColumn: "1 / -1" } : undefined}>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                {label}
            </Typography>
            <Typography sx={{ wordBreak: "break-word", whiteSpace: multiline ? "pre-wrap" : undefined }}>
                {value}
            </Typography>
        </Box>
    );
}

function EmptyText({ children }: { children: ReactNode }) {
    return <Typography color="text.secondary">{children}</Typography>;
}
