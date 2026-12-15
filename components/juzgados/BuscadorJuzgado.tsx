"use client";

import { useState } from "react";
import { Alert, Autocomplete, Button, TextField } from "@mui/material";
import useJuzgados from "@/hooks/useJuzgados";
import { buscarJuzgado, describirJuzgado, filtrarJuzgados } from "@/lib/juzgados";
import type { JuzgadoResumen } from "@/types/juzgado";

type BuscadorJuzgadoProps = {
    // ID del juzgado elegido
    value: number | null;
    onChange: (juzgado: JuzgadoResumen | null) => void;
    disabled?: boolean;
    error?: string;
};

// Campo para elegir un juzgado escribiendo parte de su nombre
export default function BuscadorJuzgado({
    value,
    onChange,
    disabled = false,
    error,
}: BuscadorJuzgadoProps) {
    const { status, juzgados, error: errorCarga, reintentar } = useJuzgados();
    const [texto, setTexto] = useState("");

    if (status === "error") {
        return (
            <Alert
                severity="error"
                action={
                    <Button color="inherit" size="small" onClick={reintentar}>
                        Reintentar
                    </Button>
                }
            >
                {errorCarga}
            </Alert>
        );
    }

    return (
        <Autocomplete
            // Se vuelve a montar al habilitarlo: si se deshabilitó mientras tenía el foco,
            // el Autocomplete descarta lo que se escribe después
            key={disabled ? "deshabilitado" : "habilitado"}
            options={juzgados}
            loading={status === "loading"}
            value={value === null ? null : buscarJuzgado(juzgados, value)}
            onChange={(_, juzgado) => onChange(juzgado)}
            onInputChange={(_, nuevo) => setTexto(nuevo)}
            // Enter elige la primera coincidencia, pero solo si se escribió algo
            autoHighlight={texto !== ""}
            filterOptions={(opciones, { inputValue }) => filtrarJuzgados(opciones, inputValue)}
            getOptionLabel={describirJuzgado}
            getOptionKey={({ id_juzgado }) => id_juzgado}
            isOptionEqualToValue={(opcion, elegido) => opcion.id_juzgado === elegido.id_juzgado}
            disabled={disabled}
            fullWidth
            size="small"
            loadingText="Cargando juzgados..."
            noOptionsText="No se encontraron juzgados"
            renderInput={(params) => (
                <TextField
                    {...params}
                    error={!!error}
                    helperText={error}
                    placeholder="Escriba parte del nombre"
                    slotProps={{
                        ...params.slotProps,
                        htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Buscar juzgado" },
                    }}
                />
            )}
        />
    );
}
