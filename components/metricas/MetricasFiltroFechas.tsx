"use client";

import { useState, type FormEvent } from "react";
import { Button, Paper, TextField } from "@mui/material";
import type { MetricasFiltro } from "@/services/solicitudes/solicitudService";
import { hayRango } from "@/lib/metricas/rango";
import { metricasButtonSx, metricasCardSx } from "@/components/metricas/estilos";

type MetricasFiltroFechasProps = {
    // Rango aplicado actualmente
    filtro: MetricasFiltro;
    disabled?: boolean;
    onApply: (filtro: MetricasFiltro) => void;
};

// Filtro por fecha de creación, compartido por todas las vistas de Métricas (CU-12)
export default function MetricasFiltroFechas({
    filtro,
    disabled = false,
    onApply,
}: MetricasFiltroFechasProps) {
    // Valores del formulario: recién se consultan al presionar "Aplicar"
    const [desde, setDesde] = useState(filtro.fecha_desde ?? "");
    const [hasta, setHasta] = useState(filtro.fecha_hasta ?? "");

    // Las fechas YYYY-MM-DD se pueden comparar como texto
    const rangoInvalido = desde !== "" && hasta !== "" && desde > hasta;
    const sinCambios =
        desde === (filtro.fecha_desde ?? "") && hasta === (filtro.fecha_hasta ?? "");

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (rangoInvalido || sinCambios) return;

        onApply({
            ...(desde && { fecha_desde: desde }),
            ...(hasta && { fecha_hasta: hasta }),
        });
    };

    const handleClear = () => {
        setDesde("");
        setHasta("");
        if (hayRango(filtro)) onApply({});
    };

    return (
        <Paper
            component="form"
            onSubmit={handleSubmit}
            elevation={0}
            sx={{
                ...metricasCardSx,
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
                disabled={disabled || rangoInvalido || sinCambios}
                sx={{ ...metricasButtonSx, py: 0.9 }}
            >
                Aplicar
            </Button>

            <Button
                type="button"
                variant="text"
                onClick={handleClear}
                disabled={disabled || (!hayRango(filtro) && !desde && !hasta)}
                sx={{ ...metricasButtonSx, py: 0.9 }}
            >
                Limpiar
            </Button>
        </Paper>
    );
}
