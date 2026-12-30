"use client";

import Link from "next/link";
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
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import MoveToInboxOutlinedIcon from "@mui/icons-material/MoveToInboxOutlined";
import TransferenciasFiltros from "@/components/transferencias/TransferenciasFiltros";
import TransferenciasTable from "@/components/transferencias/TransferenciasTable";
import useExportarTransferencia from "@/hooks/useExportarTransferencia";
import useTransferencias from "@/hooks/useTransferencias";
import { NEW_TRANSFERENCIA_PATH } from "@/config/transferencias";

// Listado de transferencias (CU-22). Lo ven el administrador y el funcionario,
// y desde acá se carga una nueva (CU-15)
export default function TransferenciasList() {
    const {
        status,
        transferencias,
        total,
        page,
        pageSize,
        nextPage,
        previousPage,
        retry,
        hayFiltros,
        aplicarFiltros,
    } = useTransferencias();

    // Exportación en CSV de cada transferencia (CU-16)
    const exportacion = useExportarTransferencia();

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
                        TRANSFERENCIAS
                    </Typography>

                    <Typography variant="h4" sx={{ color: "#142D4E", fontWeight: 700 }}>
                        Listado de transferencias
                    </Typography>
                </Box>

                <Button
                    component={Link}
                    href={NEW_TRANSFERENCIA_PATH}
                    variant="contained"
                    startIcon={<AddRoundedIcon />}
                    sx={{ px: 2.5, py: 1.2, borderRadius: 3, boxShadow: "none" }}
                >
                    Cargar transferencia
                </Button>
            </Box>

            <TransferenciasFiltros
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
                            Cargando transferencias...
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
                                ? "No se pudieron buscar las transferencias. Por favor, intente nuevamente"
                                : "No se pudieron cargar las transferencias"}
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

                {status === "success" && transferencias.length === 0 && (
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
                        <MoveToInboxOutlinedIcon sx={{ color: "#94A3B8", fontSize: 40 }} />

                        <Typography sx={{ color: "#64748B" }}>
                            {hayFiltros
                                ? "No se encontraron transferencias para los datos ingresados"
                                : "No hay transferencias registradas para mostrar"}
                        </Typography>
                    </Box>
                )}

                {status === "success" && transferencias.length > 0 && (
                    <>
                        <TransferenciasTable
                            transferencias={transferencias}
                            onExportar={exportacion.exportar}
                            exportando={exportacion.exportando}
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
                            labelRowsPerPage="Transferencias por página:"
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

            {/* Error al exportar (CU-16, caso de error 3.1) */}
            <Snackbar
                open={exportacion.error !== ""}
                autoHideDuration={6000}
                onClose={(_, reason) => {
                    if (reason !== "clickaway") exportacion.cerrarError();
                }}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                {exportacion.error ? (
                    <Alert severity="error" variant="filled" onClose={exportacion.cerrarError}>
                        {exportacion.error}
                    </Alert>
                ) : undefined}
            </Snackbar>
        </Box>
    );
}
