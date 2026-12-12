"use client";

import {
    Box,
    Button,
    Chip,
    CircularProgress,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from "@mui/material";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import EstadoChip, { getEstadoColors } from "@/components/solicitudes/EstadoChip";
import { metricasButtonSx, metricasCardSx } from "@/components/metricas/estilos";
import useMetricasPorFuncionario from "@/hooks/useMetricasPorFuncionario";
import { describirRango } from "@/lib/metricas/rango";
import type { FilaFuncionario } from "@/lib/metricas/porFuncionario";
import type { MetricasFiltro } from "@/services/solicitudes/solicitudService";

// Mensaje del CU-12 (caso de error 2.1)
const ERROR_CARGA = "No se pudieron cargar las métricas. Por favor, intente nuevamente";

const HEADER_CELL_SX = {
    color: "#34445A",
    fontSize: "0.8rem",
    fontWeight: 700,
    backgroundColor: "#F8FAFC",
    whiteSpace: "nowrap",
} as const;

const NUMBER_CELL_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" } as const;

// Barra apilada: un tramo por estado, proporcional a su cantidad
function BarraDistribucion({ fila }: { fila: FilaFuncionario }) {
    if (fila.total === 0) {
        return <Box sx={{ height: 10, borderRadius: 1, bgcolor: "#EEF2F6" }} />;
    }

    return (
        <Box
            sx={{
                display: "flex",
                height: 10,
                borderRadius: 1,
                overflow: "hidden",
                bgcolor: "#EEF2F6",
            }}
        >
            {fila.estados
                .filter((estado) => estado.cantidad > 0)
                .map((estado) => (
                    <Tooltip
                        key={estado.id_estado}
                        title={`${estado.nombre}: ${estado.cantidad} de ${fila.total}`}
                        placement="top"
                        arrow
                    >
                        <Box
                            sx={{
                                width: `${(estado.cantidad / fila.total) * 100}%`,
                                bgcolor: getEstadoColors(estado.nombre).color,
                            }}
                        />
                    </Tooltip>
                ))}
        </Box>
    );
}

type MetricasPorFuncionarioProps = {
    // Rango de fechas aplicado (lo maneja la página de Métricas)
    filtro: MetricasFiltro;
};

// Vista por funcionario: solicitudes asignadas a cada uno, por estado (CU-12, paso 5)
export default function MetricasPorFuncionario({ filtro }: MetricasPorFuncionarioProps) {
    const { status, filas, retry } = useMetricasPorFuncionario(filtro);

    // Columnas de estados: el catálogo que devuelve el backend (igual para todos)
    const estados = filas.find((fila) => fila.estados.length > 0)?.estados ?? [];

    return (
        <Paper elevation={0} sx={{ ...metricasCardSx, overflow: "hidden" }}>
            {status === "loading" && (
                <Box
                    role="status"
                    aria-live="polite"
                    sx={{ py: 10, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}
                >
                    <CircularProgress size={36} />
                    <Typography sx={{ color: "#64748B", fontSize: "0.9rem" }}>
                        Cargando métricas...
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
                    <Typography sx={{ color: "#263445", fontWeight: 600 }}>{ERROR_CARGA}</Typography>
                    <Button variant="contained" onClick={retry} sx={{ ...metricasButtonSx, px: 3 }}>
                        Reintentar
                    </Button>
                </Box>
            )}

            {status === "success" && filas.length === 0 && (
                <Typography sx={{ color: "#64748B", textAlign: "center", py: 10, px: 2 }}>
                    No hay funcionarios activos para mostrar.
                </Typography>
            )}

            {status === "success" && filas.length > 0 && (
                <Box sx={{ p: { xs: 2, md: 3 } }}>
                    <Typography sx={{ color: "#64748B", fontSize: "0.85rem", mb: 2 }}>
                        {describirRango(filtro)}. Solicitudes asignadas actualmente a cada funcionario.
                    </Typography>

                    {/* Referencia de colores de la barra */}
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 2 }}>
                        {estados.map((estado) => (
                            <EstadoChip key={estado.id_estado} nombre={estado.nombre} />
                        ))}
                    </Box>

                    <TableContainer>
                        <Table size="small" aria-label="Solicitudes por funcionario y estado">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={HEADER_CELL_SX}>Funcionario</TableCell>
                                    <TableCell
                                        sx={{ ...HEADER_CELL_SX, width: "30%", display: { xs: "none", md: "table-cell" } }}
                                    >
                                        Distribución
                                    </TableCell>
                                    {estados.map((estado) => (
                                        <TableCell key={estado.id_estado} align="right" sx={HEADER_CELL_SX}>
                                            {estado.nombre}
                                        </TableCell>
                                    ))}
                                    <TableCell align="right" sx={HEADER_CELL_SX}>Total</TableCell>
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {filas.map((fila) => (
                                    <TableRow key={fila.id_usuario} hover>
                                        <TableCell>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                <Typography sx={{ fontWeight: 600, color: "#263445", fontSize: "0.9rem" }}>
                                                    {fila.nombre}
                                                </Typography>
                                                {!fila.activo && (
                                                    <Chip label="Inactivo" size="small" variant="outlined" />
                                                )}
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>
                                            <BarraDistribucion fila={fila} />
                                        </TableCell>
                                        {estados.map((estado) => (
                                            <TableCell key={estado.id_estado} align="right" sx={NUMBER_CELL_SX}>
                                                {fila.estados.find((e) => e.id_estado === estado.id_estado)?.cantidad ?? 0}
                                            </TableCell>
                                        ))}
                                        <TableCell align="right" sx={{ ...NUMBER_CELL_SX, fontWeight: 700 }}>
                                            {fila.total}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    <Typography sx={{ color: "#64748B", fontSize: "0.8rem", mt: 2 }}>
                        Se muestran los funcionarios activos y los inactivos que tienen
                        solicitudes asignadas en el período.
                    </Typography>
                </Box>
            )}
        </Paper>
    );
}
