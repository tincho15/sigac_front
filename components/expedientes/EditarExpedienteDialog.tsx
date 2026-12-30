"use client";

import { useState, type FormEvent } from "react";
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    TextField,
    Typography,
} from "@mui/material";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import { useAuth } from "@/components/auth/AuthContext";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import Field from "@/components/solicitudes/FormField";
import { SOLICITUD_LIMITS } from "@/config/solicitudes";
import { buildCambiosExpediente, toExpedienteForm } from "@/lib/expedientes/editarExpediente";
import {
    validateExpediente,
    type CampoIdentificador,
    type ExpedienteErrors,
} from "@/lib/solicitudes/solicitudForm";
import { UPDATE_ERROR, updateExpediente } from "@/services/expedientes/expedienteService";
import { SessionExpiredError, SolicitudServiceError } from "@/services/solicitudes/solicitudService";
import type { ExpedienteListItem } from "@/types/expediente";

const CAMPOS: { campo: CampoIdentificador; label: string; placeholder: string }[] = [
    { campo: "iue", label: "IUE", placeholder: "2-12345/2024" },
    { campo: "nro_archivo", label: "Nro. de archivo", placeholder: "Número de archivo" },
    { campo: "ficha", label: "Ficha", placeholder: "Ficha" },
];

type EditarExpedienteDialogProps = {
    expediente: ExpedienteListItem;
    onClose: () => void;
    // Se llama cuando los cambios ya se guardaron
    onSaved: () => void;
};

// Diálogo para corregir los datos de un expediente. Se monta de nuevo para cada uno,
// así que el estado inicial se toma directamente de sus datos.
export default function EditarExpedienteDialog({
    expediente,
    onClose,
    onSaved,
}: EditarExpedienteDialogProps) {
    const { logout } = useAuth();

    const [formData, setFormData] = useState(() => toExpedienteForm(expediente));
    const [errors, setErrors] = useState<ExpedienteErrors>({});
    const [submitError, setSubmitError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const cambios = buildCambiosExpediente(expediente, formData);
    // Quitar el juzgado no es un cambio que se pueda enviar, pero al guardar se avisa que falta
    const hayCambios = Object.keys(cambios).length > 0 || !formData.id_juzgado;

    const handleChange = (campo: CampoIdentificador | "id_juzgado", valor: string) => {
        setFormData((prev) => ({ ...prev, [campo]: valor }));
        setErrors((prev) => ({ ...prev, [campo]: undefined, identificador: undefined }));
        setSubmitError("");
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (isSubmitting || !hayCambios) return;

        const nuevosErrores = validateExpediente(formData);
        setErrors(nuevosErrores);
        if (Object.keys(nuevosErrores).length > 0) return;

        setIsSubmitting(true);
        setSubmitError("");

        try {
            await updateExpediente(expediente.id_expediente, cambios);
            onSaved();
        } catch (error) {
            if (error instanceof SessionExpiredError) {
                void logout();
                return;
            }

            // El mensaje del backend indica qué corregir (IUE repetido, sin permisos, etc.)
            setSubmitError(error instanceof SolicitudServiceError ? error.message : UPDATE_ERROR);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog
            open
            onClose={isSubmitting ? undefined : onClose}
            maxWidth="sm"
            fullWidth
            aria-labelledby="editar-expediente-titulo"
        >
            <DialogTitle
                id="editar-expediente-titulo"
                sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    backgroundColor: "#F8FAFC",
                    color: "#142D4E",
                    fontSize: "1rem",
                    fontWeight: 700,
                }}
            >
                <EditRoundedIcon sx={{ color: "#24476A" }} />
                Editar expediente
            </DialogTitle>

            <DialogContent>
                <Box
                    component="form"
                    id="editar-expediente-form"
                    noValidate
                    onSubmit={handleSubmit}
                    sx={{ display: "flex", flexDirection: "column", gap: 2.5, pt: 3 }}
                >
                    {CAMPOS.map(({ campo, label, placeholder }) => (
                        <Field key={campo} label={label}>
                            <TextField
                                size="small"
                                fullWidth
                                disabled={isSubmitting}
                                value={formData[campo]}
                                onChange={(e) => handleChange(campo, e.target.value)}
                                placeholder={placeholder}
                                error={!!errors[campo] || !!errors.identificador}
                                helperText={errors[campo]}
                                slotProps={{
                                    htmlInput: {
                                        "aria-label": label,
                                        maxLength: SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH,
                                    },
                                }}
                            />
                        </Field>
                    ))}

                    <Field label="Juzgado *">
                        <BuscadorJuzgado
                            value={formData.id_juzgado ? Number(formData.id_juzgado) : null}
                            onChange={(juzgado) =>
                                handleChange("id_juzgado", juzgado ? String(juzgado.id_juzgado) : "")
                            }
                            disabled={isSubmitting}
                            error={errors.id_juzgado}
                        />
                    </Field>

                    <Typography sx={{ color: "#64748B", fontSize: "0.8rem", px: 1 }}>
                        Los cambios se aplican al expediente en todas las solicitudes y
                        transferencias que lo incluyen.
                    </Typography>

                    {(errors.identificador || submitError) && (
                        <Alert severity="error">{errors.identificador || submitError}</Alert>
                    )}
                </Box>
            </DialogContent>

            <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
                <Button
                    onClick={onClose}
                    disabled={isSubmitting}
                    variant="outlined"
                    sx={{
                        borderRadius: 3,
                        color: "#475569",
                        backgroundColor: "#F1F3F5",
                        border: "1px solid #D8DEE6",
                    }}
                >
                    Cancelar
                </Button>
                <Button
                    type="submit"
                    form="editar-expediente-form"
                    variant="contained"
                    disabled={isSubmitting || !hayCambios}
                    sx={{ borderRadius: 3, boxShadow: "none" }}
                >
                    {isSubmitting ? "Guardando..." : "Guardar cambios"}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
