"use client";

import { useState } from "react";
import { Box, Tab, Tabs, Typography } from "@mui/material";
import MetricasFiltroFechas from "@/components/metricas/MetricasFiltroFechas";
import MetricasPorFuncionario from "@/components/metricas/MetricasPorFuncionario";
import MetricasSolicitudes from "@/components/metricas/MetricasSolicitudes";
import type { MetricasFiltro } from "@/services/solicitudes/solicitudService";

type Vista = "general" | "funcionarios";

// Métricas (CU-12): vista general por estado (paso 2) y por funcionario (paso 5).
// El rango de fechas es uno solo y lo usan las dos vistas: al cambiar de
// pestaña se mantiene el período elegido.
export default function Metricas() {
    const [filtro, setFiltro] = useState<MetricasFiltro>({});
    const [vista, setVista] = useState<Vista>("general");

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
                    Métricas de solicitudes
                </Typography>
            </Box>

            <MetricasFiltroFechas filtro={filtro} onApply={setFiltro} />

            <Tabs
                value={vista}
                onChange={(_, nueva: Vista) => setVista(nueva)}
                aria-label="Vistas de métricas"
                sx={{ mb: 3, borderBottom: "1px solid #E0E6ED" }}
            >
                <Tab value="general" label="General" />
                <Tab value="funcionarios" label="Por funcionario" />
            </Tabs>

            {/* Solo se monta la vista elegida: cada una consulta sus datos al mostrarse */}
            {vista === "general" ? (
                <MetricasSolicitudes filtro={filtro} />
            ) : (
                <MetricasPorFuncionario filtro={filtro} />
            )}
        </Box>
    );
}
