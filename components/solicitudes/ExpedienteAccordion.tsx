
"use client";

import { memo } from "react";
import {
    Accordion,
    AccordionDetails,
    AccordionSummary,
    Box,
    Button,
    Chip,
    Link,
    TextField,
    Typography,
} from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import FormField from "@/components/solicitudes/FormField";
import { SOLICITUD_LIMITS } from "@/config/solicitudes";
import useJuzgados from "@/hooks/useJuzgados";
import { buscarJuzgado, describirJuzgado } from "@/lib/juzgados";
import type {
    ExpedienteErrors,
    ExpedienteField,
    ExpedienteFormData,
} from "@/lib/solicitudes/solicitudForm";
import type { JuzgadoResumen } from "@/types/juzgado";

const EXPEDIENTE_FIELDS: {
    field: ExpedienteField;
    label: string;
    placeholder: string;
}[] = [
    { field: "iue", label: "IUE", placeholder: "2-12345/2024" },
    { field: "ficha", label: "Ficha", placeholder: "Ficha" },
    { field: "nro_archivo", label: "Nro. de archivo", placeholder: "Número de archivo" },
];

// Resumen que se muestra con el expediente plegado
function describeExpediente(expediente: ExpedienteFormData, juzgados: JuzgadoResumen[]) {
    const partes = [
        expediente.iue.trim() && `IUE ${expediente.iue.trim()}`,
        expediente.ficha.trim() && `Ficha ${expediente.ficha.trim()}`,
        expediente.nro_archivo.trim() && `Archivo ${expediente.nro_archivo.trim()}`,
        expediente.id_juzgado &&
            describirJuzgado(buscarJuzgado(juzgados, Number(expediente.id_juzgado))),
    ].filter(Boolean);

    return partes.length > 0 ? partes.join(" · ") : "Sin datos cargados";
}

type ExpedienteAccordionProps = {
    expediente: ExpedienteFormData;
    index: number;
    errors?: ExpedienteErrors;
    expanded: boolean;
    disabled: boolean;
    onToggle: (key: number, expanded: boolean) => void;
    onChange: (key: number, field: ExpedienteField, value: string) => void;
    onRemove: (key: number) => void;
    // Solo en el alta desde un documento: el usuario revisó un dato leído con dudas
    onConfirmarLectura?: (key: number, field: ExpedienteField) => void;
};

const porcentaje = (confianza: number) => `${Math.round(confianza * 100)}%`;

// Estado del expediente leído del documento: ya registrado (se vincula) o nuevo (se crea)
function EstadoLectura({ registrado }: { registrado: boolean }) {
    return (
        <Chip
            size="small"
            label={registrado ? "Ya registrado" : "Nuevo"}
            color={registrado ? "success" : "default"}
            variant={registrado ? "filled" : "outlined"}
            sx={{ flexShrink: 0, fontWeight: 600 }}
        />
    );
}

// Memoizado: al escribir en un expediente no se vuelven a renderizar los demás,
// lo que importa cuando la solicitud tiene muchos expedientes
function ExpedienteAccordion({
    expediente,
    index,
    errors,
    expanded,
    disabled,
    onToggle,
    onChange,
    onRemove,
    onConfirmarLectura,
}: ExpedienteAccordionProps) {
    const { juzgados } = useJuzgados();
    const hasErrors = !!errors && Object.values(errors).some(Boolean);
    const dudosos = expediente.lectura?.dudosos ?? {};
    const hayDudosos = Object.keys(dudosos).length > 0;
    const summaryId = `expediente-${expediente.key}-summary`;
    const detailsId = `expediente-${expediente.key}-details`;

    return (
        <Accordion
            disableGutters
            elevation={0}
            expanded={expanded}
            onChange={(_, isExpanded) => onToggle(expediente.key, isExpanded)}
            // Los campos de los expedientes plegados no se montan en el DOM
            slotProps={{ transition: { unmountOnExit: true } }}
            sx={{
                border: "1px solid",
                borderColor: hasErrors ? "#F1B4B4" : "#E0E6ED",
                borderRadius: "10px !important",
                overflow: "hidden",
                "&::before": { display: "none" },
            }}
        >
            <AccordionSummary
                id={summaryId}
                aria-controls={detailsId}
                expandIcon={<ExpandMoreRoundedIcon />}
                sx={{
                    px: { xs: 2, md: 2.5 },
                    backgroundColor: expanded ? "#F8FAFC" : "transparent",
                    "& .MuiAccordionSummary-content": {
                        minWidth: 0,
                        alignItems: "center",
                        gap: 2,
                    },
                }}
            >
                <Typography sx={{ fontWeight: 700, color: "#263445", flexShrink: 0 }}>
                    Expediente {index + 1}
                </Typography>

                <Typography
                    noWrap
                    sx={{ color: "#64748B", fontSize: "0.85rem", minWidth: 0, flex: 1 }}
                >
                    {describeExpediente(expediente, juzgados)}
                </Typography>

                {expediente.lectura && (
                    <EstadoLectura registrado={expediente.id_registrado !== undefined} />
                )}

                {hayDudosos && !hasErrors && (
                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 0.5,
                            color: "#A86400",
                            fontSize: "0.8rem",
                            flexShrink: 0,
                        }}
                    >
                        <WarningAmberRoundedIcon sx={{ fontSize: 18 }} aria-hidden />
                        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                            Lectura dudosa
                        </Box>
                    </Box>
                )}

                {hasErrors && (
                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 0.5,
                            color: "#D32F2F",
                            fontSize: "0.8rem",
                            flexShrink: 0,
                        }}
                    >
                        <ErrorOutlineRoundedIcon sx={{ fontSize: 18 }} />
                        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                            Revisar datos
                        </Box>
                    </Box>
                )}
            </AccordionSummary>

            <AccordionDetails
                id={detailsId}
                sx={{
                    px: { xs: 2, md: 2.5 },
                    pt: 2.5,
                    pb: 2,
                    borderTop: "1px solid #E8EDF2",
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                }}
            >
                <Box
                    sx={{
                        display: "grid",
                        gridTemplateColumns: {
                            xs: "1fr",
                            sm: "1fr 1fr",
                            md: "repeat(3, 1fr)",
                        },
                        gap: 2,
                    }}
                >
                    {EXPEDIENTE_FIELDS.map(({ field, label, placeholder }) => {
                        const confianza = dudosos[field as keyof typeof dudosos];
                        // El error de validación tiene prioridad sobre el aviso de lectura dudosa
                        const dudoso = confianza !== undefined && !errors?.[field];

                        return (
                        <FormField key={field} label={label}>
                            <TextField
                                fullWidth
                                size="small"
                                disabled={disabled}
                                value={expediente[field]}
                                onChange={(e) => onChange(expediente.key, field, e.target.value)}
                                error={!!errors?.[field]}
                                color={dudoso ? "warning" : undefined}
                                focused={dudoso || undefined}
                                helperText={
                                    errors?.[field] ??
                                    (dudoso ? (
                                        <Box component="span" sx={{ color: "#A86400" }}>
                                            Lectura dudosa ({porcentaje(confianza)}), compárelo con
                                            el original.{" "}
                                            {onConfirmarLectura && (
                                                <Link
                                                    component="button"
                                                    type="button"
                                                    disabled={disabled}
                                                    onClick={() =>
                                                        onConfirmarLectura(expediente.key, field)
                                                    }
                                                    aria-label={`${label} del expediente ${index + 1} es correcto`}
                                                    sx={{ verticalAlign: "baseline", fontSize: "inherit" }}
                                                >
                                                    Es correcto
                                                </Link>
                                            )}
                                        </Box>
                                    ) : undefined)
                                }
                                placeholder={placeholder}
                                slotProps={{
                                    htmlInput: {
                                        maxLength: SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH,
                                    },
                                }}
                            />
                        </FormField>
                        );
                    })}

                    {/* En su propia fila: los nombres de los juzgados son largos */}
                    <Box sx={{ gridColumn: "1 / -1" }}>
                        <FormField label="Juzgado *">
                            <BuscadorJuzgado
                                value={expediente.id_juzgado ? Number(expediente.id_juzgado) : null}
                                onChange={(juzgado) =>
                                    onChange(
                                        expediente.key,
                                        "id_juzgado",
                                        juzgado ? String(juzgado.id_juzgado) : ""
                                    )
                                }
                                disabled={disabled}
                                error={errors?.id_juzgado}
                            />
                        </FormField>
                    </Box>
                </Box>

                {/* Expediente ya registrado (edición): sus datos son compartidos */}
                {expediente.id_expediente !== undefined && (
                    <Typography sx={{ color: "#64748B", fontSize: "0.8rem", px: 1 }}>
                        {expediente.ubicacion
                            ? `Ubicación: ${expediente.ubicacion}. `
                            : ""}
                        Los cambios en IUE, ficha, número de archivo o juzgado se aplican
                        al expediente en todas las solicitudes que lo incluyen.
                    </Typography>
                )}

                {/* Alta desde un documento: el expediente ya existe y se vincula */}
                {expediente.lectura && expediente.id_registrado !== undefined && (
                    <Typography sx={{ color: "#64748B", fontSize: "0.8rem", px: 1 }}>
                        Ya está registrado: se vincula a la solicitud sin duplicarse. Si cambia su
                        IUE, ficha, número de archivo o juzgado, se guarda como un expediente nuevo
                        o se busca por esos datos.
                    </Typography>
                )}

                {errors?.identificador && (
                    <Typography sx={{ color: "#D32F2F", fontSize: "0.8rem", px: 1 }}>
                        {errors.identificador}
                    </Typography>
                )}

                <FormField label="Observaciones del expediente">
                    <TextField
                        fullWidth
                        size="small"
                        disabled={disabled}
                        value={expediente.observaciones}
                        onChange={(e) =>
                            onChange(expediente.key, "observaciones", e.target.value)
                        }
                        error={!!errors?.observaciones}
                        helperText={errors?.observaciones}
                        placeholder="Observaciones (opcional)"
                        slotProps={{
                            htmlInput: { maxLength: SOLICITUD_LIMITS.OBSERVACIONES_MAX_LENGTH },
                        }}
                    />
                </FormField>

                <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                    <Button
                        size="small"
                        startIcon={<DeleteOutlineRoundedIcon fontSize="small" />}
                        onClick={() => onRemove(expediente.key)}
                        disabled={disabled}
                        aria-label={`Quitar expediente ${index + 1}`}
                        sx={{
                            color: "#64748B",
                            borderRadius: 2,
                            "&:hover": { color: "#D32F2F", backgroundColor: "#FDECEC" },
                        }}
                    >
                        Quitar expediente
                    </Button>
                </Box>
            </AccordionDetails>
        </Accordion>
    );
}

export default memo(ExpedienteAccordion);
