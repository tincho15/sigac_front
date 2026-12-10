"use client";

import {
    Box,
    Button,
    CircularProgress,
    Paper,
    Tooltip,
    Typography,
} from "@mui/material";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import EstadoChip from "@/components/solicitudes/EstadoChip";
import useMetricasSolicitudes from "@/hooks/useMetricasSolicitudes";
import { describirRango, hayRango } from "@/lib/metricas/rango";
import { metricasButtonSx as buttonSx, metricasCardSx as cardSx } from "@/components/metricas/estilos";
import type { MetricasFiltro } from "@/services/solicitudes/solicitudService";

function formatPorcentaje(cantidad: number, total: number) {
    if (total === 0) return "0%";

    return `${((cantidad / total) * 100).toLocaleString("es-UY", {
        maximumFractionDigits: 1,
    })}%`;
}

type MetricasSolicitudesProps = {
    // Rango de fechas aplicado (lo maneja la página de Métricas)
    filtro: MetricasFiltro;
};

// Vista general: cantidad de solicitudes por estado (CU-12, paso 2)
export default function MetricasSolicitudes({ filtro }: MetricasSolicitudesProps) {
    const { status, metricas, error, retry } = useMetricasSolicitudes(filtro);

    const hayFiltroAplicado = hayRango(filtro);
    const isLoading = status === "loading";

    return (
        <>
            {/* Resultado */}
            <Paper elevation={0} sx={{ ...cardSx, overflow: "hidden" }}>
                {isLoading && (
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

                        <Typography sx={{ color: "#263445", fontWeight: 600 }}>
                            {error || "No se pudieron obtener las métricas."}
                        </Typography>

                        <Button variant="contained" onClick={retry} sx={{ ...buttonSx, px: 3 }}>
                            Reintentar
                        </Button>
                    </Box>
                )}

                {status === "success" && metricas && (
                    <Box sx={{ p: { xs: 2.5, md: 4 } }}>
                        {/* Total del rango */}
                        <Typography sx={{ color: "#64748B", fontSize: "0.85rem", mb: 0.5 }}>
                            {describirRango(metricas)}
                        </Typography>

                        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, mb: 4 }}>
                            <Typography
                                sx={{
                                    color: "#142D4E",
                                    fontSize: "2.75rem",
                                    fontWeight: 700,
                                    lineHeight: 1.1,
                                }}
                            >
                                {metricas.total.toLocaleString("es-UY")}
                            </Typography>

                            <Typography sx={{ color: "#64748B" }}>
                                {metricas.total === 1 ? "solicitud" : "solicitudes"}
                            </Typography>
                        </Box>

                        {/* Cantidad por estado: la barra muestra la proporción sobre el total */}
                        <Box
                            component="ul"
                            aria-label="Cantidad de solicitudes por estado"
                            sx={{
                                listStyle: "none",
                                m: 0,
                                p: 0,
                                display: "flex",
                                flexDirection: "column",
                                gap: 2,
                            }}
                        >
                            {metricas.estados.map((estado) => {
                                const porcentaje = formatPorcentaje(
                                    estado.cantidad,
                                    metricas.total
                                );
                                const ancho =
                                    metricas.total > 0
                                        ? (estado.cantidad / metricas.total) * 100
                                        : 0;

                                return (
                                    <Box
                                        component="li"
                                        key={estado.id_estado}
                                        // Cada estado es su propia grilla: las columnas de
                                        // ancho fijo mantienen alineadas todas las filas
                                        sx={{
                                            display: "grid",
                                            gridTemplateColumns: {
                                                xs: "1fr auto",
                                                sm: "160px minmax(0, 1fr) 130px",
                                            },
                                            gridTemplateAreas: {
                                                xs: '"estado valor" "barra barra"',
                                                sm: '"estado barra valor"',
                                            },
                                            columnGap: 2.5,
                                            alignItems: "center",
                                        }}
                                    >
                                        <Box sx={{ gridArea: "estado", minWidth: 0 }}>
                                            <EstadoChip nombre={estado.nombre} />
                                        </Box>

                                        <Typography
                                            sx={{
                                                gridArea: "valor",
                                                color: "#263445",
                                                fontWeight: 700,
                                                textAlign: "right",
                                                fontVariantNumeric: "tabular-nums",
                                                whiteSpace: "nowrap",
                                            }}
                                        >
                                            {estado.cantidad.toLocaleString("es-UY")}
                                            <Box
                                                component="span"
                                                sx={{
                                                    display: "inline-block",
                                                    minWidth: 56,
                                                    textAlign: "right",
                                                    ml: 1,
                                                    color: "#64748B",
                                                    fontWeight: 400,
                                                    fontSize: "0.85rem",
                                                }}
                                            >
                                                {porcentaje}
                                            </Box>
                                        </Typography>

                                        <Tooltip
                                            title={`${estado.nombre}: ${estado.cantidad} de ${metricas.total} (${porcentaje})`}
                                            placement="top"
                                            arrow
                                        >
                                            <Box
                                                aria-hidden
                                                sx={{
                                                    gridArea: "barra",
                                                    // Área de hover más alta que la barra
                                                    py: 1,
                                                }}
                                            >
                                                <Box
                                                    sx={{
                                                        height: 10,
                                                        borderRadius: 1,
                                                        bgcolor: "#EEF2F6",
                                                        overflow: "hidden",
                                                    }}
                                                >
                                                    <Box
                                                        sx={{
                                                            width: `${ancho}%`,
                                                            height: "100%",
                                                            borderRadius: 1,
                                                            bgcolor: "primary.light",
                                                            transition: "width 0.3s ease",
                                                        }}
                                                    />
                                                </Box>
                                            </Box>
                                        </Tooltip>
                                    </Box>
                                );
                            })}
                        </Box>

                        {metricas.total === 0 && (
                            <Typography sx={{ color: "#64748B", fontSize: "0.9rem", mt: 3 }}>
                                {hayFiltroAplicado
                                    ? "No hay solicitudes creadas en el rango seleccionado."
                                    : "Todavía no hay solicitudes registradas."}
                            </Typography>
                        )}
                    </Box>
                )}
            </Paper>
        </>
    );
}
