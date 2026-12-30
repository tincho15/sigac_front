"use client";

import { useLayoutEffect, useState } from "react";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Paper,
    Snackbar,
    TablePagination,
    Typography,
} from "@mui/material";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import EditarExpedienteDialog from "@/components/expedientes/EditarExpedienteDialog";
import ExpedientesFiltros from "@/components/expedientes/ExpedientesFiltros";
import ExpedientesTable from "@/components/expedientes/ExpedientesTable";
import useExpedientes from "@/hooks/useExpedientes";
import type { ExpedienteListItem } from "@/types/expediente";

// Listado de expedientes. Lo ven y lo editan el administrador y el funcionario; si el
// funcionario no tiene permiso sobre un expediente, el backend lo rechaza al guardar
export default function ExpedientesList() {
    const {
        status,
        expedientes,
        total,
        page,
        pageSize,
        nextPage,
        previousPage,
        retry,
        hayFiltros,
        aplicarFiltros,
    } = useExpedientes();

    const [enEdicion, setEnEdicion] = useState<ExpedienteListItem | null>(null);
    const [guardado, setGuardado] = useState(false);

    // Al salir del listado la página se oculta sin desmontarse (cacheComponents):
    // se cierra el diálogo para que no siga abierto al volver
    useLayoutEffect(() => {
        return () => {
            setEnEdicion(null);
            setGuardado(false);
        };
    }, []);

    const handleSaved = () => {
        setEnEdicion(null);
        setGuardado(true);
        // Vuelve a pedir la misma página con los mismos filtros
        retry();
    };

    return (
        <Box sx={{ maxWidth: 1280, mx: "auto", py: { xs: 2, md: 4 } }}>
            {/* Encabezado */}
            <Box sx={{ mb: 4 }}>
                <Typography
                    sx={{
                        color: "#64748B",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        letterSpacing: 1,
                        mb: 1,
                    }}
                >
                    EXPEDIENTES
                </Typography>

                <Typography variant="h4" sx={{ color: "#142D4E", fontWeight: 700 }}>
                    Listado de expedientes
                </Typography>
            </Box>

            <ExpedientesFiltros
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
                            Cargando expedientes...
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
                        <ErrorOutlineRoundedIcon sx={{ color: "#D32F2F", fontSize: 40 }} />

                        <Typography sx={{ color: "#263445", fontWeight: 600 }}>
                            {hayFiltros
                                ? "No se pudieron buscar los expedientes. Por favor, intente nuevamente"
                                : "No se pudieron cargar los expedientes"}
                        </Typography>

                        <Button
                            variant="contained"
                            onClick={retry}
                            sx={{ px: 3, py: 1.2, borderRadius: 3, boxShadow: "none" }}
                        >
                            Reintentar
                        </Button>
                    </Box>
                )}

                {status === "success" && expedientes.length === 0 && (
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
                        <FolderOutlinedIcon sx={{ color: "#94A3B8", fontSize: 40 }} />

                        <Typography sx={{ color: "#64748B" }}>
                            {hayFiltros
                                ? "No se encontraron expedientes para los datos ingresados"
                                : "No hay expedientes registrados para mostrar"}
                        </Typography>
                    </Box>
                )}

                {status === "success" && expedientes.length > 0 && (
                    <>
                        <ExpedientesTable expedientes={expedientes} onEditar={setEnEdicion} />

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
                            labelRowsPerPage="Expedientes por página:"
                            labelDisplayedRows={({ from, to, count }) => `${from}-${to} de ${count}`}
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

            {enEdicion && (
                <EditarExpedienteDialog
                    key={enEdicion.id_expediente}
                    expediente={enEdicion}
                    onClose={() => setEnEdicion(null)}
                    onSaved={handleSaved}
                />
            )}

            <Snackbar
                open={guardado}
                autoHideDuration={4000}
                onClose={() => setGuardado(false)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity="success" variant="filled" onClose={() => setGuardado(false)}>
                    Expediente actualizado correctamente
                </Alert>
            </Snackbar>
        </Box>
    );
}
