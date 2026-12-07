"use client";

import { useEffect, useState } from "react";
import {
    Alert,
    Autocomplete,
    Box,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    TextField,
    Typography,
} from "@mui/material";
import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";

import { useAuth } from "@/components/auth/AuthContext";
import {
    asignarSolicitud,
    SessionExpiredError,
    type AsignacionCreada,
} from "@/services/solicitudes/solicitudService";
import { getFuncionariosAsignables, type Funcionario } from "@/services/users/userService";

type AsignarSolicitudDialogProps = {
    idSolicitud: number;
    // Funcionario con la asignación vigente (null si está pendiente de asignación)
    asignadoActual: { id_usuario: number; nombre: string } | null;
    onClose: () => void;
    onAssigned: (asignacion: AsignacionCreada) => void;
};

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "success"; funcionarios: Funcionario[] };

/**
 * Asigna o reasigna una solicitud a un funcionario activo.
 * Se monta al abrirse, por lo que siempre muestra el listado actualizado.
 */
export default function AsignarSolicitudDialog({
    idSolicitud,
    asignadoActual,
    onClose,
    onAssigned,
}: AsignarSolicitudDialogProps) {
    const { logout } = useAuth();
    const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
    const [attempt, setAttempt] = useState(0);
    const [selected, setSelected] = useState<Funcionario | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");

    useEffect(() => {
        let active = true;

        getFuncionariosAsignables()
            .then((funcionarios) => {
                if (!active) return;
                setLoadState({ status: "success", funcionarios });
                setSelected(
                    funcionarios.find((f) => f.id_usuario === asignadoActual?.id_usuario) ?? null
                );
            })
            .catch((error) => {
                if (!active) return;
                setLoadState({
                    status: "error",
                    message: error instanceof Error
                        ? error.message
                        : "No se pudo obtener el listado de funcionarios.",
                });
            });

        return () => {
            active = false;
        };
    }, [attempt, asignadoActual?.id_usuario]);

    const isReasignacion = asignadoActual !== null;
    const sinCambios = selected?.id_usuario === asignadoActual?.id_usuario;

    const handleRetry = () => {
        setLoadState({ status: "loading" });
        setAttempt((current) => current + 1);
    };

    const handleSubmit = async () => {
        if (!selected || sinCambios) return;

        setSubmitting(true);
        setSubmitError("");

        try {
            const asignacion = await asignarSolicitud(idSolicitud, selected.id_usuario);
            onAssigned(asignacion);
        } catch (error) {
            if (error instanceof SessionExpiredError) {
                void logout();
                return;
            }

            setSubmitError(
                error instanceof Error ? error.message : "No se pudo asignar la solicitud."
            );
            setSubmitting(false);
        }
    };

    return (
        <Dialog
            open
            onClose={submitting ? undefined : onClose}
            maxWidth="xs"
            fullWidth
            slotProps={{ paper: { sx: { borderRadius: 3.5 } } }}
        >
            <DialogTitle
                sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    color: "#142D4E",
                    fontSize: "1.1rem",
                    fontWeight: 700,
                }}
            >
                <AssignmentIndOutlinedIcon sx={{ color: "primary.main" }} />
                {isReasignacion ? "Reasignar" : "Asignar"} solicitud #{idSolicitud}
            </DialogTitle>

            <DialogContent>
                {isReasignacion && (
                    <Typography sx={{ color: "#64748B", fontSize: "0.9rem", mb: 2 }}>
                        Actualmente asignada a <strong>{asignadoActual.nombre}</strong>.
                    </Typography>
                )}

                {loadState.status === "loading" && (
                    <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
                        <CircularProgress size={28} />
                    </Box>
                )}

                {loadState.status === "error" && (
                    <Alert
                        severity="error"
                        action={
                            <Button color="inherit" size="small" onClick={handleRetry}>
                                Reintentar
                            </Button>
                        }
                    >
                        {loadState.message}
                    </Alert>
                )}

                {loadState.status === "success" && loadState.funcionarios.length === 0 && (
                    <Alert severity="info">
                        No hay funcionarios activos a los que asignar la solicitud.
                    </Alert>
                )}

                {loadState.status === "success" && loadState.funcionarios.length > 0 && (
                    <Autocomplete
                        options={loadState.funcionarios}
                        value={selected}
                        onChange={(_, value) => {
                            setSelected(value);
                            setSubmitError("");
                        }}
                        getOptionLabel={(option) => option.nombre}
                        isOptionEqualToValue={(option, value) => option.id_usuario === value.id_usuario}
                        renderOption={(props, option) => {
                            const { key, ...optionProps } = props;
                            return (
                                <Box component="li" key={key} {...optionProps}>
                                    <Box>
                                        <Typography sx={{ fontSize: "0.9rem" }}>{option.nombre}</Typography>
                                        <Typography sx={{ fontSize: "0.75rem", color: "#64748B" }}>
                                            {option.email}
                                        </Typography>
                                    </Box>
                                </Box>
                            );
                        }}
                        disabled={submitting}
                        noOptionsText="No se encontraron funcionarios"
                        renderInput={(params) => (
                            <TextField {...params} label="Funcionario" autoFocus sx={{ mt: 1 }} />
                        )}
                    />
                )}

                {submitError && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                        {submitError}
                    </Alert>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                <Button onClick={onClose} disabled={submitting} sx={{ borderRadius: 3 }}>
                    Cancelar
                </Button>
                <Button
                    onClick={() => void handleSubmit()}
                    variant="contained"
                    disabled={!selected || sinCambios || submitting}
                    sx={{ borderRadius: 3, px: 2.5, boxShadow: "none" }}
                >
                    {submitting ? "Asignando..." : isReasignacion ? "Reasignar" : "Asignar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
