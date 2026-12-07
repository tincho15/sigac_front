"use client";

import { useState, type FormEvent } from "react";
import {
    Box,
    Button,
    CircularProgress,
    Paper,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import EstadoChip from "@/components/solicitudes/EstadoChip";
import useMetricasSolicitudes from "@/hooks/useMetricasSolicitudes";
import type { MetricasSolicitudes as Metricas } from "@/services/solicitudes/solicitudService";

const cardSx = {
    border: "1px solid #E0E6ED",
    borderRadius: 3,
    boxShadow: "0 4px 18px rgba(20, 45, 78, 0.04)",
} as const;

const buttonSx = { px: 2.5, py: 1.2, borderRadius: 3, boxShadow: "none" } as const;

// YYYY-MM-DD -> DD/MM/YYYY (sin pasar por Date para no correr el día por zona horaria)
function formatFecha(fecha: string) {
    const [anio, mes, dia] = fecha.split("-");
    return `${dia}/${mes}/${anio}`;
}

function describirRango({ fecha_desde, fecha_hasta }: Metricas) {
    if (fecha_desde && fecha_hasta) {
        return `Solicitudes creadas entre el ${formatFecha(fecha_desde)} y el ${formatFecha(fecha_hasta)}`;
    }
    if (fecha_desde) return `Solicitudes creadas desde el ${formatFecha(fecha_desde)}`;
    if (fecha_hasta) return `Solicitudes creadas hasta el ${formatFecha(fecha_hasta)}`;
    return "Todas las solicitudes registradas";
}

function formatPorcentaje(cantidad: number, total: number) {
    if (total === 0) return "0%";

    return `${((cantidad / total) * 100).toLocaleString("es-UY", {
        maximumFractionDigits: 1,
    })}%`;
}

export default function MetricasSolicitudes() {
    const { status, metricas, error, filtro, applyFiltro, retry } =
        useMetricasSolicitudes();

    // Valores del formulario: recién se consultan al presionar "Aplicar"
    const [desde, setDesde] = useState("");
    const [hasta, setHasta] = useState("");

    // Las fechas YYYY-MM-DD se pueden comparar como texto
    const rangoInvalido = desde !== "" && hasta !== "" && desde > hasta;
    const hayFiltroAplicado = Boolean(filtro.fecha_desde || filtro.fecha_hasta);
    const sinCambios =
        desde === (filtro.fecha_desde ?? "") && hasta === (filtro.fecha_hasta ?? "");
    const isLoading = status === "loading";

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (rangoInvalido || sinCambios) return;

        applyFiltro({
            ...(desde && { fecha_desde: desde }),
            ...(hasta && { fecha_hasta: hasta }),
        });
    };

    const handleClear = () => {
        setDesde("");
        setHasta("");
        if (hayFiltroAplicado) applyFiltro({});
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
                    MÉTRICAS DE PROGRESO
                </Typography>

                <Typography variant="h4" sx={{ color: "#142D4E", fontWeight: 700 }}>
                    Solicitudes por estado
                </Typography>
            </Box>

            {/* Filtro por fecha de creación */}
            <Paper
                component="form"
                onSubmit={handleSubmit}
                elevation={0}
                sx={{
                    ...cardSx,
                    p: 2.5,
                    mb: 3,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "flex-start",
                    gap: 2,
                }}
            >
                <TextField
                    label="Creadas desde"
                    type="date"
                    size="small"
                    value={desde}
                    onChange={(event) => setDesde(event.target.value)}
                    error={rangoInvalido}
                    slotProps={{
                        inputLabel: { shrink: true },
                        htmlInput: { max: hasta || undefined },
                    }}
                    sx={{ minWidth: 190 }}
                />

                <TextField
                    label="Creadas hasta"
                    type="date"
                    size="small"
                    value={hasta}
                    onChange={(event) => setHasta(event.target.value)}
                    error={rangoInvalido}
                    helperText={
                        rangoInvalido
                            ? "La fecha hasta no puede ser anterior a la fecha desde"
                            : undefined
                    }
                    slotProps={{
                        inputLabel: { shrink: true },
                        htmlInput: { min: desde || undefined },
                    }}
                    sx={{ minWidth: 190 }}
                />

                <Button
                    type="submit"
                    variant="contained"
                    disabled={isLoading || rangoInvalido || sinCambios}
                    sx={{ ...buttonSx, py: 0.9 }}
                >
                    Aplicar
                </Button>

                <Button
                    type="button"
                    variant="text"
                    onClick={handleClear}
                    disabled={isLoading || (!hayFiltroAplicado && !desde && !hasta)}
                    sx={{ ...buttonSx, py: 0.9 }}
                >
                    Limpiar
                </Button>
            </Paper>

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
        </Box>
    );
}
