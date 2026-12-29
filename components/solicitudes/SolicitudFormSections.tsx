"use client";

import {
    Box,
    Button,
    Divider,
    MenuItem,
    Paper,
    TextField,
    Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import NoteAddRoundedIcon from "@mui/icons-material/NoteAddRounded";
import type { ReactNode } from "react";
import ExpedienteAccordion from "@/components/solicitudes/ExpedienteAccordion";
import Field from "@/components/solicitudes/FormField";
import { SOLICITUD_LIMITS, TIPOS_SOLICITUD } from "@/config/solicitudes";
import type {
    ExpedienteField,
    ExpedienteFormData,
    FormErrors,
    SolicitudField,
    SolicitudFormData,
} from "@/lib/solicitudes/solicitudForm";

// Secciones del formulario de solicitudes, compartidas por el alta y la edición

export function CardHeader({
    icon,
    title,
    description,
    action,
}: {
    icon: ReactNode;
    title: string;
    description: string;
    action?: ReactNode;
}) {
    return (
        <Box
            sx={{
                px: { xs: 2.5, md: 4 },
                py: 3,
                backgroundColor: "#F8FAFC",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 2,
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                <Box
                    sx={{
                        width: 46,
                        height: 46,
                        borderRadius: 2.5,
                        backgroundColor: "#E8F0FA",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        color: "#24476A",
                    }}
                >
                    {icon}
                </Box>

                <Box>
                    <Typography
                        sx={{ fontWeight: 700, color: "#263445", fontSize: "1.05rem" }}
                    >
                        {title}
                    </Typography>

                    <Typography sx={{ color: "#64748B", fontSize: "0.85rem", mt: 0.5 }}>
                        {description}
                    </Typography>
                </Box>
            </Box>

            {action}
        </Box>
    );
}

export const cardSx = {
    border: "1px solid #E0E6ED",
    borderRadius: 3,
    overflow: "hidden",
    boxShadow: "0 4px 18px rgba(20, 45, 78, 0.04)",
};

export const secondaryButtonSx = {
    py: 1.2,
    px: 2.5,
    borderRadius: 3,
    color: "#475569",
    backgroundColor: "#F1F3F5",
    border: "1px solid #D8DEE6",
    "&:hover": {
        backgroundColor: "#E5E9EF",
        borderColor: "#C5CDD8",
    },
};

type DatosSolicitudCardProps = {
    formData: SolicitudFormData;
    errors: FormErrors["solicitud"];
    disabled: boolean;
    description: string;
    onChange: (field: SolicitudField, value: string | number) => void;
};

// Tipo, origen y observaciones de la solicitud
export function DatosSolicitudCard({
    formData,
    errors,
    disabled,
    description,
    onChange,
}: DatosSolicitudCardProps) {
    return (
        <Paper elevation={0} sx={cardSx}>
            <CardHeader
                icon={<NoteAddRoundedIcon sx={{ fontSize: 25 }} />}
                title="Información de la solicitud"
                description={description}
            />

            <Divider sx={{ borderColor: "#E8EDF2" }} />

            <Box
                sx={{
                    px: { xs: 2.5, md: 4 },
                    py: 4,
                    display: "flex",
                    flexDirection: "column",
                    gap: 3,
                }}
            >
                <Box
                    sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                        gap: 3,
                    }}
                >
                    <Field label="Tipo de solicitud *">
                        <TextField
                            select
                            fullWidth
                            disabled={disabled}
                            value={formData.id_tipo}
                            onChange={(e) =>
                                onChange(
                                    "id_tipo",
                                    e.target.value === "" ? "" : Number(e.target.value)
                                )
                            }
                            error={!!errors.id_tipo}
                            helperText={errors.id_tipo}
                            slotProps={{
                                select: {
                                    displayEmpty: true,
                                    renderValue: (selected) =>
                                        selected === "" ? (
                                            <span style={{ color: "#94A3B8" }}>
                                                Seleccione un tipo
                                            </span>
                                        ) : (
                                            TIPOS_SOLICITUD.find(
                                                (tipo) => tipo.id_tipo === selected
                                            )?.nombre
                                        ),
                                },
                            }}
                        >
                            {TIPOS_SOLICITUD.map((tipo) => (
                                <MenuItem key={tipo.id_tipo} value={tipo.id_tipo}>
                                    {tipo.nombre}
                                </MenuItem>
                            ))}
                        </TextField>
                    </Field>

                    <Field label="Origen *">
                        <TextField
                            fullWidth
                            disabled={disabled}
                            value={formData.origen}
                            onChange={(e) => onChange("origen", e.target.value)}
                            error={!!errors.origen}
                            helperText={errors.origen}
                            placeholder="Quién realiza la solicitud (p. ej. Juzgado 3)"
                            slotProps={{
                                htmlInput: { maxLength: SOLICITUD_LIMITS.ORIGEN_MAX_LENGTH },
                            }}
                        />
                    </Field>
                </Box>

                <Field label="Observaciones">
                    <TextField
                        fullWidth
                        multiline
                        minRows={3}
                        disabled={disabled}
                        value={formData.observaciones}
                        onChange={(e) => onChange("observaciones", e.target.value)}
                        error={!!errors.observaciones}
                        helperText={errors.observaciones}
                        placeholder="Observaciones de la solicitud (opcional)"
                        slotProps={{
                            htmlInput: {
                                maxLength: SOLICITUD_LIMITS.OBSERVACIONES_MAX_LENGTH,
                            },
                        }}
                    />
                </Field>
            </Box>
        </Paper>
    );
}

type ExpedientesCardProps = {
    expedientes: ExpedienteFormData[];
    expandedKey: number | null;
    errors: FormErrors;
    disabled: boolean;
    description: string;
    onAdd: () => void;
    onToggle: (key: number, expanded: boolean) => void;
    onChange: (key: number, field: ExpedienteField, value: string) => void;
    onRemove: (key: number) => void;
    // Solo en el alta desde un documento: confirmar un dato leído con dudas
    onConfirmarLectura?: (key: number, field: ExpedienteField) => void;
};

// Lista de expedientes de la solicitud, en acordeón
export function ExpedientesCard({
    expedientes,
    expandedKey,
    errors,
    disabled,
    description,
    onAdd,
    onToggle,
    onChange,
    onRemove,
    onConfirmarLectura,
}: ExpedientesCardProps) {
    const canAddExpediente = expedientes.length < SOLICITUD_LIMITS.MAX_EXPEDIENTES;

    return (
        <Paper elevation={0} sx={cardSx}>
            <CardHeader
                icon={<FolderOpenRoundedIcon sx={{ fontSize: 25 }} />}
                title={`Expedientes (${expedientes.length})`}
                description={description}
                action={
                    <Button
                        variant="outlined"
                        startIcon={<AddRoundedIcon />}
                        onClick={onAdd}
                        disabled={disabled || !canAddExpediente}
                        sx={{ borderRadius: 3, py: 1 }}
                    >
                        Agregar expediente
                    </Button>
                }
            />

            <Divider sx={{ borderColor: "#E8EDF2" }} />

            <Box
                sx={{
                    px: { xs: 2.5, md: 4 },
                    py: 3,
                    display: "flex",
                    flexDirection: "column",
                    gap: 1.5,
                }}
            >
                {expedientes.length === 0 && (
                    <Typography
                        sx={{
                            color: errors.solicitud.expedientes ? "#D32F2F" : "#64748B",
                            textAlign: "center",
                            py: 2,
                        }}
                    >
                        {errors.solicitud.expedientes ??
                            "No hay expedientes agregados a la solicitud."}
                    </Typography>
                )}

                {expedientes.map((expediente, index) => (
                    <ExpedienteAccordion
                        key={expediente.key}
                        expediente={expediente}
                        index={index}
                        errors={errors.expedientes[expediente.key]}
                        expanded={expandedKey === expediente.key}
                        disabled={disabled}
                        onToggle={onToggle}
                        onChange={onChange}
                        onRemove={onRemove}
                        onConfirmarLectura={onConfirmarLectura}
                    />
                ))}

                {/* Con muchos expedientes evita volver arriba para agregar otro */}
                {expedientes.length > 0 && (
                    <Button
                        startIcon={<AddRoundedIcon />}
                        onClick={onAdd}
                        disabled={disabled || !canAddExpediente}
                        sx={{
                            mt: 0.5,
                            py: 1.2,
                            borderRadius: 2.5,
                            border: "1px dashed #C5CDD8",
                            color: "#24476A",
                            "&:hover": { backgroundColor: "#F1F5FA" },
                        }}
                    >
                        {canAddExpediente
                            ? "Agregar otro expediente"
                            : `Máximo de ${SOLICITUD_LIMITS.MAX_EXPEDIENTES} expedientes alcanzado`}
                    </Button>
                )}
            </Box>
        </Paper>
    );
}
