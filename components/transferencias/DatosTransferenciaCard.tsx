"use client";

import { useState } from "react";
import { Box, Button, MenuItem, Paper, TextField } from "@mui/material";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import FormField from "@/components/solicitudes/FormField";
import { CardHeader, cardSx, secondaryButtonSx } from "@/components/solicitudes/SolicitudFormSections";
import { TRANSFERENCIA_LIMITS } from "@/config/transferencias";
import {
    hoy,
    type DatosTransferencia,
    type ErroresDatos,
} from "@/lib/transferencias/transferenciaForm";
import type { JuzgadoResumen } from "@/types/transferencia";

const OTRO_JUZGADO = "otro";

const describirJuzgado = ({ id_juzgado, numero, nombre }: JuzgadoResumen) =>
    nombre ? `${nombre}${numero ? ` (Nº ${numero})` : ""}` : `Juzgado con ID ${id_juzgado}`;

type DatosTransferenciaCardProps = {
    datos: DatosTransferencia;
    errores: ErroresDatos;
    juzgados: JuzgadoResumen[];
    // Lo que dice el archivo, para compararlo con el juzgado elegido
    juzgadoExtraido: string | null;
    departamentoExtraido: string | null;
    comprobandoJuzgado: boolean;
    disabled: boolean;
    onChange: (campo: Exclude<keyof DatosTransferencia, "id_juzgado">, value: string) => void;
    // Devuelve true si el juzgado es válido. Con null se quita el elegido
    onJuzgado: (idJuzgado: number | null) => Promise<boolean>;
};

export default function DatosTransferenciaCard({
    datos,
    errores,
    juzgados,
    juzgadoExtraido,
    departamentoExtraido,
    comprobandoJuzgado,
    disabled,
    onChange,
    onJuzgado,
}: DatosTransferenciaCardProps) {
    const [otro, setOtro] = useState(juzgados.length === 0);
    const [idManual, setIdManual] = useState("");
    const idManualValido = /^[1-9]\d{0,8}$/.test(idManual.trim());

    const enElArchivo = [juzgadoExtraido, departamentoExtraido].filter(Boolean).join(", ");
    const ayudaJuzgado = comprobandoJuzgado
        ? "Comprobando los expedientes en el juzgado..."
        : enElArchivo
          ? `En el archivo: ${enElArchivo}`
          : "El archivo no indica el juzgado";

    const usarManual = async () => {
        if (!idManualValido || disabled) return;
        if (await onJuzgado(Number(idManual))) setOtro(false);
    };

    return (
        <Paper elevation={0} sx={cardSx}>
            <CardHeader
                icon={<DescriptionRoundedIcon sx={{ fontSize: 25 }} />}
                title="Datos de la transferencia"
                description="Revise lo que se leyó del archivo y complete lo que falte."
            />

            <Box
                sx={{
                    p: { xs: 2.5, md: 4 },
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" },
                    gap: 3,
                }}
            >
                <Box sx={{ gridColumn: "1 / -1" }}>
                    <FormField label="Juzgado que envía *">
                        <TextField
                            select
                            fullWidth
                            size="small"
                            disabled={disabled}
                            value={otro ? OTRO_JUZGADO : (datos.id_juzgado ?? "")}
                            onChange={(event) => {
                                const esOtro = event.target.value === OTRO_JUZGADO;
                                setOtro(esOtro);
                                void onJuzgado(esOtro ? null : Number(event.target.value));
                            }}
                            error={!!errores.id_juzgado}
                            helperText={errores.id_juzgado ?? ayudaJuzgado}
                            slotProps={{
                                select: {
                                    displayEmpty: true,
                                    SelectDisplayProps: { "aria-label": "Juzgado que envía" },
                                },
                            }}
                        >
                            <MenuItem value="" disabled>
                                Seleccione un juzgado
                            </MenuItem>
                            {juzgados.map((juzgado) => (
                                <MenuItem key={juzgado.id_juzgado} value={juzgado.id_juzgado}>
                                    {describirJuzgado(juzgado)}
                                </MenuItem>
                            ))}
                            <MenuItem value={OTRO_JUZGADO}>Otro juzgado (indicar ID)</MenuItem>
                        </TextField>

                        {/* TODO: reemplazar por un buscador cuando el gateway exponga el catálogo de juzgados */}
                        {otro && (
                            <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
                                <TextField
                                    size="small"
                                    disabled={disabled}
                                    value={idManual}
                                    onChange={(event) => setIdManual(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter") void usarManual();
                                    }}
                                    placeholder="ID del juzgado"
                                    error={!!idManual.trim() && !idManualValido}
                                    helperText={
                                        idManual.trim() && !idManualValido
                                            ? "Debe ser un número entero positivo"
                                            : undefined
                                    }
                                    slotProps={{
                                        htmlInput: {
                                            inputMode: "numeric",
                                            "aria-label": "ID del juzgado",
                                        },
                                    }}
                                />
                                <Button
                                    variant="outlined"
                                    disabled={disabled || !idManualValido}
                                    onClick={() => void usarManual()}
                                    sx={{ ...secondaryButtonSx, py: 0.9 }}
                                >
                                    Usar este juzgado
                                </Button>
                            </Box>
                        )}
                    </FormField>
                </Box>

                <FormField label="Funcionario que recibe *">
                    <TextField
                        fullWidth
                        size="small"
                        disabled={disabled}
                        value={datos.usuario_receptor}
                        onChange={(event) => onChange("usuario_receptor", event.target.value)}
                        error={!!errores.usuario_receptor}
                        helperText={errores.usuario_receptor}
                        placeholder="Nombre de quien recibió los expedientes"
                        slotProps={{
                            htmlInput: {
                                maxLength: TRANSFERENCIA_LIMITS.USUARIO_RECEPTOR_MAX_LENGTH,
                                "aria-label": "Funcionario que recibe",
                            },
                        }}
                    />
                </FormField>

                <FormField label="Fecha">
                    <TextField
                        type="date"
                        fullWidth
                        size="small"
                        disabled={disabled}
                        value={datos.fecha}
                        onChange={(event) => onChange("fecha", event.target.value)}
                        error={!!errores.fecha}
                        helperText={errores.fecha ?? (datos.fecha ? undefined : "Vacía: se usa la de hoy")}
                        slotProps={{ htmlInput: { max: hoy(), "aria-label": "Fecha" } }}
                    />
                </FormField>

                <Box sx={{ gridColumn: "1 / -1" }}>
                    <FormField label="Observaciones">
                        <TextField
                            fullWidth
                            multiline
                            minRows={2}
                            maxRows={8}
                            size="small"
                            disabled={disabled}
                            value={datos.observaciones}
                            onChange={(event) => onChange("observaciones", event.target.value)}
                            error={!!errores.observaciones}
                            helperText={errores.observaciones}
                            placeholder="Observaciones (opcional)"
                            slotProps={{ htmlInput: { "aria-label": "Observaciones" } }}
                        />
                    </FormField>
                </Box>
            </Box>
        </Paper>
    );
}
