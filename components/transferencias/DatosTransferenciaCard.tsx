"use client";

import { useState } from "react";
import { Box, MenuItem, Paper, TextField } from "@mui/material";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import FormField from "@/components/solicitudes/FormField";
import { CardHeader, cardSx } from "@/components/solicitudes/SolicitudFormSections";
import BuscadorReceptor from "@/components/transferencias/BuscadorReceptor";
import { describirJuzgado } from "@/lib/juzgados";
import {
    hoy,
    type DatosTransferencia,
    type ErroresDatos,
} from "@/lib/transferencias/transferenciaForm";
import type { JuzgadoResumen } from "@/types/juzgado";

const OTRO_JUZGADO = "otro";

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
    onJuzgado: (juzgado: JuzgadoResumen | null) => Promise<boolean>;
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
    // El que se está comprobando
    const [buscado, setBuscado] = useState<number | null>(null);

    const enElArchivo = [juzgadoExtraido, departamentoExtraido].filter(Boolean).join(", ");
    const ayudaJuzgado = comprobandoJuzgado
        ? "Comprobando los expedientes en el juzgado..."
        : enElArchivo
          ? `En el archivo: ${enElArchivo}`
          : "El archivo no indica el juzgado";

    const usarOtro = async (juzgado: JuzgadoResumen | null) => {
        if (!juzgado) return;

        setBuscado(juzgado.id_juzgado);
        if (await onJuzgado(juzgado)) setOtro(false);
        setBuscado(null);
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
                                const elegido = juzgados.find(
                                    ({ id_juzgado }) => id_juzgado === Number(event.target.value)
                                );
                                setOtro(!elegido);
                                void onJuzgado(elegido ?? null);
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
                            <MenuItem value={OTRO_JUZGADO}>Otro juzgado (buscar por nombre)</MenuItem>
                        </TextField>

                        {/* El elegido se comprueba y pasa al selector de arriba */}
                        {otro && (
                            <BuscadorJuzgado
                                value={buscado}
                                onChange={(juzgado) => void usarOtro(juzgado)}
                                disabled={disabled}
                            />
                        )}
                    </FormField>
                </Box>

                <FormField label="Funcionario que recibe *">
                    <BuscadorReceptor
                        value={datos.usuario_receptor}
                        onChange={(value) => onChange("usuario_receptor", value)}
                        disabled={disabled}
                        error={errores.usuario_receptor}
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
