
"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Paper,
    Snackbar,
    Typography,
    TablePagination,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import { useAuth } from "@/components/auth/AuthContext";
import AsignarSolicitudDialog from "@/components/solicitudes/AsignarSolicitudDialog";
import SolicitudesFiltros from "@/components/solicitudes/SolicitudesFiltros";
import SolicitudesTable from "@/components/solicitudes/SolicitudesTable";
import useSolicitudes from "@/hooks/useSolicitudes";
import {
    SessionExpiredError,
    type Solicitud,
} from "@/services/solicitudes/solicitudService";
import { ROLES } from "@/config/roles";
// Formulario de alta (T-24). Solo el administrador ingresa solicitudes (CU-06).
import { NEW_SOLICITUD_PATH } from "@/config/solicitudes";

const UPDATE_ESTADO_ERROR =
    "No se pudo actualizar el estado de la solicitud. Por favor, intente nuevamente";

export default function SolicitudesList() {
    const { user } = useAuth();

    const {
        status,
        solicitudes,
        total,
        page,
        pageSize,
        nextPage,
        previousPage,
        retry,
        hayFiltros,
        aplicarFiltros,
        updateEstado,
        updateAsignado,
    } = useSolicitudes();

    const isAdmin = user?.rol.nombre === ROLES.ADMINISTRADOR;
    const canCreate = isAdmin;
    const canAssign = isAdmin;

    // Solicitud seleccionada para asignar (null: diálogo cerrado)
    const [asignando, setAsignando] = useState<Solicitud | null>(null);
    const [feedback, setFeedback] = useState("");

    // Mensaje de error del último cambio de estado (null = sin mensaje)
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Si el cambio falla se avisa al usuario y el listado conserva el estado anterior.
    // Si sale bien no se muestra aviso: la fila ya refleja el nuevo estado.
    const handleUpdateEstado = useCallback(
        async (idSolicitud: number, idEstado: number) => {
            try {
                await updateEstado(idSolicitud, idEstado);
            } catch (error) {
                // Con la sesión vencida el hook ya inició el cierre de sesión
                if (error instanceof SessionExpiredError) return;

                setErrorMessage(UPDATE_ESTADO_ERROR);
            }
        },
        [updateEstado]
    );

    return (
        <Box sx={{ maxWidth: 1280, mx: "auto", py: { xs: 2, md: 4 } }}>
            {/* Encabezado */}
            <Box
                sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 2,
                    mb: 4,
                }}
            >
                <Box>
                    <Typography
                        sx={{
                            color: "#64748B",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            letterSpacing: 1,
                            mb: 1,
                        }}
                    >
                        GESTIÓN DE SOLICITUDES
                    </Typography>

                    <Typography
                        variant="h4"
                        sx={{ color: "#142D4E", fontWeight: 700 }}
                    >
                        Listado de solicitudes
                    </Typography>
                </Box>

                {canCreate && (
                    <Button
                        component={Link}
                        href={NEW_SOLICITUD_PATH}
                        variant="contained"
                        startIcon={<AddRoundedIcon />}
                        sx={{
                            px: 2.5,
                            py: 1.2,
                            borderRadius: 3,
                            boxShadow: "none",
                        }}
                    >
                        Agregar
                    </Button>
                )}
            </Box>

            {/* Filtros (CU-14 y CU-17). Las solicitudes visibles las limita el backend */}
            <SolicitudesFiltros
                disabled={status === "loading"}
                onBuscar={aplicarFiltros}
                onLimpiar={() => aplicarFiltros({})}
            />

            {/* Tarjeta con el listado */}
            <Paper
                elevation={0}
                sx={{
                    border: "1px solid #E0E6ED",
                    borderRadius: 3,
                    overflow: "hidden",
                    boxShadow: "0 4px 18px rgba(20, 45, 78, 0.04)",
                }}
            >
                {status === "loading" && (
                    <Box
                        role="status"
                        aria-live="polite"
                        sx={{
                            py: 10,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 2,
                        }}
                    >
                        <CircularProgress size={36} />

                        <Typography sx={{ color: "#64748B", fontSize: "0.9rem" }}>
                            Cargando solicitudes...
                        </Typography>
                    </Box>
                )}

                {status === "error" && (
                    <Box
                        role="alert"
                        sx={{
                            py: 10,
                            px: 2,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 2,
                            textAlign: "center",
                        }}
                    >
                        <ErrorOutlineRoundedIcon
                            sx={{ color: "#D32F2F", fontSize: 40 }}
                        />

                        <Typography sx={{ color: "#263445", fontWeight: 600 }}>
                            {/* Con filtros, mensaje del CU-17 (caso de error 4.1) */}
                            {hayFiltros
                                ? "No se pudieron buscar las solicitudes. Por favor, intente nuevamente"
                                : "No se pudieron cargar las solicitudes"}
                        </Typography>

                        <Button
                            variant="contained"
                            onClick={retry}
                            sx={{
                                px: 3,
                                py: 1.2,
                                borderRadius: 3,
                                boxShadow: "none",
                            }}
                        >
                            Reintentar
                        </Button>
                    </Box>
                )}

                {status === "success" && solicitudes.length === 0 && (
                    <Box
                        sx={{
                            py: 10,
                            px: 2,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 2,
                            textAlign: "center",
                        }}
                    >
                        <AssignmentOutlinedIcon
                            sx={{ color: "#94A3B8", fontSize: 40 }}
                        />

                        <Typography sx={{ color: "#64748B" }}>
                            {/* Con filtros, mensaje del CU-14 (curso alternativo 5.1) */}
                            {hayFiltros
                                ? "No se encontraron solicitudes para los datos ingresados"
                                : "No hay solicitudes ingresadas para mostrar"}
                        </Typography>
                    </Box>
                )}

                {status === "success" && solicitudes.length > 0 && (
                    <>
                        <SolicitudesTable
                            solicitudes={solicitudes}
                            onUpdateEstado={handleUpdateEstado}
                            onAssign={canAssign ? setAsignando : undefined}
                        />

                        <TablePagination
                            component="div"
                            count={total}
                            page={page - 1}
                            rowsPerPage={pageSize}
                            rowsPerPageOptions={[10]}
                            onPageChange={(_, newPage) => {
                                if (newPage > page - 1) {
                                    nextPage();
                                } else {
                                    previousPage();
                                }
                            }}
                            labelRowsPerPage="Solicitudes por página:"
                            labelDisplayedRows={({ from, to, count }) =>
                                `${from}-${to} de ${count}`
                            }
                            sx={{
                                borderTop: "1px solid #E0E6ED",
                                color: "#64748B",
                                ".MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows": {
                                    fontSize: "0.8rem",
                                },
                            }}
                        />
                    </>
                )}
            </Paper>

            {asignando && (
                <AsignarSolicitudDialog
                    idSolicitud={asignando.id_solicitud}
                    asignadoActual={asignando.asignado}
                    onClose={() => setAsignando(null)}
                    onAssigned={(asignacion) => {
                        updateAsignado(asignacion.id_solicitud, asignacion.asignado);
                        setFeedback(
                            `Solicitud #${asignacion.id_solicitud} asignada a ${asignacion.asignado.nombre}.`
                        );
                        setAsignando(null);
                    }}
                />
            )}

            {/* Aviso de asignación guardada */}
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

            {/* Error al cambiar el estado: la fila conserva el estado anterior */}
            <Snackbar
                open={errorMessage !== null}
                autoHideDuration={5000}
                onClose={(_, reason) => {
                    if (reason !== "clickaway") setErrorMessage(null);
                }}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                {errorMessage ? (
                    <Alert
                        severity="error"
                        variant="filled"
                        onClose={() => setErrorMessage(null)}
                    >
                        {errorMessage}
                    </Alert>
                ) : undefined}
            </Snackbar>
        </Box>
    );
}