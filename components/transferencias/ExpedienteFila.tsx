"use client";

import { memo } from "react";
import { Chip, IconButton, TableCell, TableRow, TextField, Typography } from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import type {
    CampoExpediente,
    ErroresFila,
    FilaExpediente,
} from "@/lib/transferencias/transferenciaForm";

export const COLUMNAS: { campo: CampoExpediente; label: string; width: string }[] = [
    { campo: "iue", label: "IUE", width: "21%" },
    { campo: "ficha", label: "Ficha", width: "18%" },
    { campo: "nro_archivo", label: "Nº de archivo", width: "18%" },
    { campo: "observaciones", label: "Observaciones", width: "25%" },
];

type ExpedienteFilaProps = {
    fila: FilaExpediente;
    numero: number;
    errores?: ErroresFila;
    disabled: boolean;
    onChange: (key: number, campo: CampoExpediente, value: string) => void;
    onQuitar: (key: number) => void;
};

export default memo(function ExpedienteFila({
    fila,
    numero,
    errores,
    disabled,
    onChange,
    onQuitar,
}: ExpedienteFilaProps) {
    const problemas = [...(errores?.general ? [errores.general] : []), ...fila.erroresServidor];
    const hayMensajes = problemas.length > 0 || fila.avisos.length > 0;
    const celdaSx = hayMensajes ? { borderBottom: "none", pb: 0.5 } : {};

    return (
        <>
            <TableRow>
                <TableCell sx={{ ...celdaSx, color: "#64748B" }}>{numero}</TableCell>

                {COLUMNAS.map(({ campo, label }) => (
                    <TableCell key={campo} sx={{ ...celdaSx, verticalAlign: "top" }}>
                        <TextField
                            fullWidth
                            size="small"
                            disabled={disabled}
                            value={fila[campo]}
                            onChange={(event) => onChange(fila.key, campo, event.target.value)}
                            error={!!errores?.[campo]}
                            helperText={errores?.[campo]}
                            slotProps={{
                                htmlInput: { "aria-label": `${label} del expediente ${numero}` },
                            }}
                        />
                    </TableCell>
                ))}

                <TableCell sx={celdaSx}>
                    {fila.id_expediente !== null && (
                        <Chip
                            label="Registrado"
                            size="small"
                            title="Ya figura en el sistema: no se duplica"
                        />
                    )}
                </TableCell>

                <TableCell sx={celdaSx} align="right">
                    <IconButton
                        size="small"
                        disabled={disabled}
                        onClick={() => onQuitar(fila.key)}
                        aria-label={`Quitar expediente ${numero}`}
                        sx={{ "&:hover": { color: "#D32F2F" } }}
                    >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                </TableCell>
            </TableRow>

            {hayMensajes && (
                <TableRow>
                    <TableCell />
                    <TableCell colSpan={COLUMNAS.length + 2} sx={{ pt: 0 }}>
                        {problemas.map((texto) => (
                            <Typography key={texto} sx={{ color: "#D32F2F", fontSize: "0.8rem" }}>
                                {texto}
                            </Typography>
                        ))}
                        {fila.avisos.map((texto) => (
                            <Typography key={texto} sx={{ color: "#8A5300", fontSize: "0.8rem" }}>
                                {texto}
                            </Typography>
                        ))}
                    </TableCell>
                </TableRow>
            )}
        </>
    );
});
