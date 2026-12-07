"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Divider,
    MenuItem,
    Paper,
    Snackbar,
    TextField,
    Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import Field from "@/components/solicitudes/FormField";
import {
    CardHeader,
    cardSx,
    DatosSolicitudCard,
    ExpedientesCard,
    secondaryButtonSx,
} from "@/components/solicitudes/SolicitudFormSections";
import useEditarSolicitudForm from "@/hooks/useEditarSolicitudForm";
import { ESTADOS_SOLICITUD } from "@/config/estados";
import { solicitudPath } from "@/config/solicitudes";

// Edición de una solicitud: sus datos (CU-11) y su estado (CU-10, curso alternativo 2.1).
// Las solicitudes finalizadas o canceladas solo permiten cambiar el estado: si se
// las reabre, se habilitan los demás campos.
export default function EditarSolicitudForm() {
    const router = useRouter();
    const { id } = useParams<{ id: string }>();

    const {
        status,
        loadError,
        solicitud,
        formData,
        expedientes,
        expandedKey,
        idEstado,
        datosEditables,
        errors,
        isSubmitting,
        submitError,
        handleChange,
        handleEstadoChange,
        handleExpedienteChange,
        addExpediente,
        toggleExpediente,
        removeExpediente,
        handleSubmit,
        clearSubmitError,
        reload,
    } = useEditarSolicitudForm(id);

    const detallePath = solicitudPath(id);

    return (
        <Box sx={{ maxWidth: 980, mx: "auto", py: { xs: 2, md: 4 } }}>
            <Box sx={{ mb: 2 }}>
                <Button component={Link} href={detallePath} startIcon={<ArrowBackIcon />}>
                    Volver al detalle
                </Button>
            </Box>

            {status === "loading" && (
                <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                    <CircularProgress />
                </Box>
            )}

            {status === "invalid" && (
                <Alert severity="warning">El identificador de la solicitud no es válido.</Alert>
            )}

            {status === "not-found" && (
                <Alert severity="info">La solicitud #{id} no existe.</Alert>
            )}

            {status === "forbidden" && (
                <Alert severity="warning">
                    No tenés permisos para modificar esta solicitud. Solo podés modificar las
                    solicitudes que tenés asignadas.
                </Alert>
            )}

            {status === "error" && (
                <Alert
                    severity="error"
                    action={
                        <Button color="inherit" size="small" onClick={() => void reload()}>
                            Reintentar
                        </Button>
                    }
                >
                    {loadError || "No se pudo obtener la solicitud."}
                </Alert>
            )}

            {status === "ready" && (
                <>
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
                            GESTIÓN DE SOLICITUDES / EDITAR
                        </Typography>

                        <Typography variant="h4" sx={{ color: "#142D4E", fontWeight: 700 }}>
                            Editar solicitud #{id}
                        </Typography>
                    </Box>

                    <Box
                        component="form"
                        noValidate
                        onSubmit={(event) => {
                            event.preventDefault();

                            void handleSubmit().then((result) => {
                                if (result === "saved") {
                                    router.push(`${detallePath}?guardado=1`);
                                } else if (result === "unchanged") {
                                    router.push(detallePath);
                                }
                            });
                        }}
                        sx={{ display: "flex", flexDirection: "column", gap: 3 }}
                    >
                        {/* Estado (CU-10, 2.1): se guarda junto con los demás cambios */}
                        <Paper elevation={0} sx={cardSx}>
                            <CardHeader
                                icon={<FlagRoundedIcon sx={{ fontSize: 25 }} />}
                                title="Estado de la solicitud"
                                description="El nuevo estado se guarda junto con los demás cambios."
                            />

                            <Divider sx={{ borderColor: "#E8EDF2" }} />

                            <Box
                                sx={{
                                    px: { xs: 2.5, md: 4 },
                                    py: 3,
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 2,
                                }}
                            >
                                <Box sx={{ maxWidth: { md: "50%" } }}>
                                    <Field label="Estado">
                                        <TextField
                                            select
                                            fullWidth
                                            disabled={isSubmitting}
                                            value={idEstado ?? ""}
                                            onChange={(e) => handleEstadoChange(Number(e.target.value))}
                                        >
                                            {ESTADOS_SOLICITUD.map((estado) => (
                                                <MenuItem key={estado.id_estado} value={estado.id_estado}>
                                                    {estado.nombre}
                                                </MenuItem>
                                            ))}
                                        </TextField>
                                    </Field>
                                </Box>

                                {!datosEditables && (
                                    <Alert severity="info">
                                        La solicitud está {solicitud?.estado.nombre.toLowerCase()}, por lo
                                        que sus datos no se pueden modificar. Para editarlos, cambiá el
                                        estado a Pendiente o En Proceso.
                                    </Alert>
                                )}
                            </Box>
                        </Paper>

                        <DatosSolicitudCard
                            formData={formData}
                            errors={errors.solicitud}
                            disabled={isSubmitting || !datosEditables}
                            description="Modifique el tipo, el origen y las observaciones de la solicitud."
                            onChange={handleChange}
                        />

                        <ExpedientesCard
                            expedientes={expedientes}
                            expandedKey={expandedKey}
                            errors={errors}
                            disabled={isSubmitting || !datosEditables}
                            description="Agregue, quite o corrija expedientes. Quitar un expediente lo desvincula de la solicitud, sin eliminarlo."
                            onAdd={addExpediente}
                            onToggle={toggleExpediente}
                            onChange={handleExpedienteChange}
                            onRemove={removeExpediente}
                        />

                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: { xs: "column", sm: "row" },
                                justifyContent: "flex-end",
                                gap: 2,
                            }}
                        >
                            {/* Cancelar no guarda nada y vuelve al detalle (CU-11, 6.1) */}
                            <Button
                                variant="outlined"
                                onClick={() => router.push(detallePath)}
                                disabled={isSubmitting}
                                sx={{ ...secondaryButtonSx, width: { xs: "100%", sm: "140px" } }}
                            >
                                Cancelar
                            </Button>

                            <Button
                                variant="contained"
                                type="submit"
                                disabled={isSubmitting}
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
                </>
            )}

            {/* Error al guardar (CU-11, 7.1 y CU-10, 3.1): lo que no se guardó conserva su valor anterior */}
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
                    {submitError?.detalle ? (
                        <>
                            <Typography sx={{ fontWeight: 700, fontSize: "0.9rem" }}>
                                {submitError.titulo}
                            </Typography>
                            <Typography sx={{ fontSize: "0.85rem" }}>{submitError.detalle}</Typography>
                        </>
                    ) : (
                        <Typography sx={{ fontSize: "0.9rem" }}>{submitError?.titulo}</Typography>
                    )}
                </Alert>
            </Snackbar>
        </Box>
    );
}
