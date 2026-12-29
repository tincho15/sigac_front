
"use client";

import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Snackbar,
    Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import {
    BotonesCargaDocumento,
    EstadoCargaDocumento,
} from "@/components/solicitudes/CargaDocumento";
import JuzgadosPorElegir from "@/components/solicitudes/JuzgadosPorElegir";
import {
    DatosSolicitudCard,
    ExpedientesCard,
    secondaryButtonSx,
} from "@/components/solicitudes/SolicitudFormSections";
import useExtraccionSolicitud from "@/hooks/useExtraccionSolicitud";
import useNuevaSolicitudForm from "@/hooks/useNuevaSolicitudForm";
import { SOLICITUDES_PATH } from "@/config/solicitudes";

export default function NuevaSolicitudForm() {
    const router = useRouter();

    const {
        formData,
        expedientes,
        expandedKey,
        errors,
        isSubmitting,
        submitError,
        handleChange,
        handleExpedienteChange,
        addExpediente,
        toggleExpediente,
        removeExpediente,
        handleSubmit,
        clearSubmitError,
        cargarExtraccion,
        estaVacio,
        confirmarLectura,
        elegirJuzgado,
        juzgadosPorElegir,
    } = useNuevaSolicitudForm();

    // Carga desde el documento de la solicitud (CU-07)
    const extraccion = useExtraccionSolicitud({ estaVacio, onAplicar: cargarExtraccion });
    const ocupado = isSubmitting || extraccion.leyendo;

    return (
        <Box sx={{ maxWidth: 980, mx: "auto", py: { xs: 2, md: 4 } }}>
            {/* Encabezado */}
            <Box
                sx={{
                    display: "flex",
                    alignItems: "flex-end",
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
                        GESTIÓN DE SOLICITUDES / AGREGAR NUEVA
                    </Typography>

                    <Typography variant="h4" sx={{ color: "#142D4E", fontWeight: 700 }}>
                        Nueva solicitud
                    </Typography>
                </Box>

                {/* Carga automática a partir de un documento */}
                <BotonesCargaDocumento disabled={ocupado} onArchivos={extraccion.leer} />
            </Box>

            <Box
                component="form"
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();

                    void handleSubmit().then((success) => {
                        if (success) {
                            router.push(SOLICITUDES_PATH);
                        }
                    });
                }}
                sx={{ display: "flex", flexDirection: "column", gap: 3 }}
            >
                <EstadoCargaDocumento
                    leyendo={extraccion.leyendo}
                    error={extraccion.error}
                    pendiente={extraccion.pendiente}
                    avisos={extraccion.avisos}
                    onCancelar={extraccion.cancelar}
                    onConfirmar={extraccion.confirmar}
                    onDescartar={extraccion.descartar}
                    onCerrarError={extraccion.cerrarError}
                    onCerrarAvisos={extraccion.cerrarAvisos}
                />

                <DatosSolicitudCard
                    formData={formData}
                    errors={errors.solicitud}
                    disabled={isSubmitting}
                    description="Ingrese el tipo, el origen y las observaciones de la solicitud."
                    onChange={handleChange}
                />

                <JuzgadosPorElegir
                    juzgados={juzgadosPorElegir}
                    disabled={ocupado}
                    onElegir={elegirJuzgado}
                />

                <ExpedientesCard
                    expedientes={expedientes}
                    expandedKey={expandedKey}
                    errors={errors}
                    disabled={isSubmitting}
                    description="Indique el juzgado y al menos uno de: IUE, número, ficha o número de archivo."
                    onAdd={addExpediente}
                    onToggle={toggleExpediente}
                    onChange={handleExpedienteChange}
                    onRemove={removeExpediente}
                    onConfirmarLectura={confirmarLectura}
                />

                {/* Botones */}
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
                        onClick={() => router.push(SOLICITUDES_PATH)}
                        disabled={isSubmitting}
                        sx={{ ...secondaryButtonSx, width: { xs: "100%", sm: "140px" } }}
                    >
                        Cancelar
                    </Button>

                    <Button
                        variant="contained"
                        type="submit"
                        disabled={ocupado}
                        aria-busy={isSubmitting}
                        startIcon={
                            isSubmitting ? (
                                <CircularProgress size={18} color="inherit" />
                            ) : undefined
                        }
                        sx={{
                            width: { xs: "100%", sm: "160px" },
                            py: 1.2,
                            borderRadius: 3,
                            boxShadow: "none",
                        }}
                    >
                        {isSubmitting ? "Guardando..." : "Guardar"}
                    </Button>
                </Box>
            </Box>

            {/* Error al registrar la solicitud */}
            <Snackbar
                open={!!submitError}
                autoHideDuration={8000}
                onClose={(_, reason) => {
                    if (reason !== "clickaway") clearSubmitError();
                }}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert
                    severity="error"
                    variant="filled"
                    onClose={clearSubmitError}
                    sx={{ width: "100%", maxWidth: 640 }}
                >
                    <Typography sx={{ fontWeight: 700, fontSize: "0.9rem" }}>
                        No se pudo guardar la solicitud
                    </Typography>
                    <Typography sx={{ fontSize: "0.85rem" }}>{submitError}</Typography>
                </Alert>
            </Snackbar>
        </Box>
    );
}
