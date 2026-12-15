"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { cardSx, secondaryButtonSx } from "@/components/solicitudes/SolicitudFormSections";
import ArchivoCard from "@/components/transferencias/ArchivoCard";
import DatosTransferenciaCard from "@/components/transferencias/DatosTransferenciaCard";
import ExpedientesCard from "@/components/transferencias/ExpedientesCard";
import { TRANSFERENCIAS_PATH } from "@/config/transferencias";
import useNuevaTransferencia from "@/hooks/useNuevaTransferencia";

function Lista({ items }: { items: string[] }) {
    if (items.length === 1) return items[0];

    return (
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {items.map((item) => (
                <li key={item}>{item}</li>
            ))}
        </Box>
    );
}

export default function NuevaTransferenciaForm() {
    const {
        archivo,
        extraccion,
        juzgados,
        datos,
        filas,
        erroresFilas,
        erroresDatos,
        faltantes,
        advertencias,
        errores,
        tarea,
        creada,
        cargarArchivo,
        elegirJuzgado,
        cambiarDato,
        cambiarFila,
        agregarFila,
        quitarFila,
        confirmar,
        reiniciar,
        limpiarErrores,
    } = useNuevaTransferencia();
    const [descartando, setDescartando] = useState(false);

    const ocupado = tarea !== null;
    const guardando = tarea === "guardando";

    const alertaErrores = errores.length > 0 && (
        <Alert severity="error" onClose={limpiarErrores}>
            <Lista items={errores} />
        </Alert>
    );

    return (
        <Box sx={{ maxWidth: 1180, mx: "auto", py: { xs: 2, md: 4 } }}>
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
                    TRANSFERENCIAS / CARGAR
                </Typography>
                <Typography variant="h4" sx={{ color: "#142D4E", fontWeight: 700 }}>
                    Cargar transferencia
                </Typography>
                {archivo && !creada && (
                    <Typography sx={{ color: "#64748B", mt: 1, overflowWrap: "anywhere" }}>
                        {archivo.name}
                    </Typography>
                )}
            </Box>

            <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {creada ? (
                    <Paper elevation={0} sx={{ ...cardSx, p: { xs: 3, md: 5 }, textAlign: "center" }}>
                        <CheckCircleRoundedIcon color="success" sx={{ fontSize: 48, mb: 1 }} />
                        <Typography role="status" variant="h6" sx={{ fontWeight: 700 }}>
                            Transferencia {creada.id_transferencia} registrada
                        </Typography>
                        <Typography sx={{ color: "#64748B", mt: 1, mb: 3 }}>
                            {creada.expedientes.length}{" "}
                            {creada.expedientes.length === 1 ? "expediente" : "expedientes"} de{" "}
                            {creada.juzgado.nombre}. Recibió: {creada.usuario_receptor}.
                        </Typography>
                        <Box sx={{ display: "flex", gap: 1.5, justifyContent: "center", flexWrap: "wrap" }}>
                            <Button
                                component={Link}
                                href={TRANSFERENCIAS_PATH}
                                variant="outlined"
                                sx={{ py: 1.2, px: 3, borderRadius: 3 }}
                            >
                                Ir al listado
                            </Button>
                            <Button
                                variant="contained"
                                onClick={reiniciar}
                                sx={{ py: 1.2, px: 3, borderRadius: 3, boxShadow: "none" }}
                            >
                                Cargar otra transferencia
                            </Button>
                        </Box>
                    </Paper>
                ) : !extraccion ? (
                    <>
                        {alertaErrores}
                        <ArchivoCard leyendo={tarea === "leyendo"} onArchivo={cargarArchivo} />
                    </>
                ) : (
                    <>
                        {advertencias.length > 0 && (
                            <Alert severity="warning">
                                <Lista items={advertencias} />
                            </Alert>
                        )}

                        <DatosTransferenciaCard
                            datos={datos}
                            errores={erroresDatos}
                            juzgados={juzgados}
                            juzgadoExtraido={extraccion.juzgado_extraido}
                            departamentoExtraido={extraccion.departamento_extraido}
                            comprobandoJuzgado={tarea === "comprobando"}
                            disabled={ocupado}
                            onChange={cambiarDato}
                            onJuzgado={elegirJuzgado}
                        />

                        <ExpedientesCard
                            filas={filas}
                            errores={erroresFilas}
                            errorGeneral={erroresDatos.expedientes}
                            disabled={ocupado}
                            onChange={cambiarFila}
                            onAgregar={agregarFila}
                            onQuitar={quitarFila}
                        />

                        {/* Junto al botón: con cientos de filas, arriba no se verían */}
                        {alertaErrores}
                        {faltantes.length > 0 && (
                            <Alert severity="error">
                                <Lista items={faltantes} />
                            </Alert>
                        )}

                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: { xs: "column", sm: "row" },
                                justifyContent: "flex-end",
                                gap: 2,
                            }}
                        >
                            <Button
                                variant="outlined"
                                disabled={ocupado}
                                onClick={() => setDescartando(true)}
                                sx={secondaryButtonSx}
                            >
                                Descartar
                            </Button>
                            <Button
                                variant="contained"
                                disabled={ocupado}
                                aria-busy={guardando}
                                startIcon={
                                    guardando ? <CircularProgress size={18} color="inherit" /> : undefined
                                }
                                onClick={() => void confirmar()}
                                sx={{ py: 1.2, px: 3, borderRadius: 3, boxShadow: "none" }}
                            >
                                {guardando ? "Registrando..." : "Confirmar transferencia"}
                            </Button>
                        </Box>
                    </>
                )}
            </Box>

            <ConfirmDialog
                open={descartando}
                title="¿Descartar la transferencia?"
                description="Se perderán las correcciones que haya hecho. Todavía no se guardó nada."
                icon={<DeleteOutlineRoundedIcon sx={{ fontSize: 23 }} />}
                confirmText="Descartar"
                onConfirm={() => {
                    setDescartando(false);
                    reiniciar();
                }}
                onCancel={() => setDescartando(false)}
            />
        </Box>
    );
}
