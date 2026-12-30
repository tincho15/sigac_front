"use client";

import { useLayoutEffect, useState, type FormEvent } from "react";
import { Alert, Box, Button, Paper, TextField, Typography } from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import Field from "@/components/solicitudes/FormField";
import { SOLICITUD_LIMITS } from "@/config/solicitudes";
import type { FiltrosExpedientes } from "@/types/expediente";

type Campos = {
    iue: string;
    nro_archivo: string;
    ficha: string;
    id_juzgado: number | null;
};

const CAMPOS_VACIOS: Campos = { iue: "", nro_archivo: "", ficha: "", id_juzgado: null };

function toFiltros(campos: Campos): FiltrosExpedientes {
    const iue = campos.iue.trim();
    const nroArchivo = campos.nro_archivo.trim();
    const ficha = campos.ficha.trim();

    return {
        ...(iue && { iue }),
        ...(nroArchivo && { nro_archivo: nroArchivo }),
        ...(ficha && { ficha }),
        ...(campos.id_juzgado !== null && { id_juzgado: campos.id_juzgado }),
    };
}

type ExpedientesFiltrosProps = {
    disabled?: boolean;
    onBuscar: (filtros: FiltrosExpedientes) => void;
    onLimpiar: () => void;
};

// Filtros del listado de expedientes, combinables. Los de texto aceptan datos
// incompletos (el backend busca coincidencias parciales), así que no se valida su formato
export default function ExpedientesFiltros({
    disabled = false,
    onBuscar,
    onLimpiar,
}: ExpedientesFiltrosProps) {
    const [campos, setCampos] = useState<Campos>(CAMPOS_VACIOS);
    const [error, setError] = useState("");

    // Al salir del listado la página se oculta sin desmontarse (cacheComponents):
    // se vacían los campos para que coincidan con el listado sin filtrar
    useLayoutEffect(() => {
        return () => {
            setCampos(CAMPOS_VACIOS);
            setError("");
        };
    }, []);

    const handleChange = <K extends keyof Campos>(campo: K, valor: Campos[K]) => {
        setCampos((prev) => ({ ...prev, [campo]: valor }));
        setError("");
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();

        const filtros = toFiltros(campos);

        if (Object.keys(filtros).length === 0) {
            setError("Debe completar los datos");
            return;
        }

        onBuscar(filtros);
    };

    const handleLimpiar = () => {
        setCampos(CAMPOS_VACIOS);
        setError("");
        onLimpiar();
    };

    const textField = (
        campo: "iue" | "nro_archivo" | "ficha",
        label: string,
        placeholder: string
    ) => (
        <Field label={label}>
            <TextField
                size="small"
                fullWidth
                disabled={disabled}
                value={campos[campo]}
                onChange={(e) => handleChange(campo, e.target.value)}
                placeholder={placeholder}
                slotProps={{
                    htmlInput: {
                        "aria-label": label,
                        maxLength: SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH,
                    },
                }}
            />
        </Field>
    );

    return (
        <Paper
            component="form"
            noValidate
            elevation={0}
            onSubmit={handleSubmit}
            sx={{
                mb: 3,
                p: { xs: 2, md: 3 },
                border: "1px solid #E0E6ED",
                borderRadius: 3,
                boxShadow: "0 4px 18px rgba(20, 45, 78, 0.04)",
            }}
        >
            <Typography sx={{ fontWeight: 700, color: "#263445", mb: 2 }}>
                Filtros
            </Typography>

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "1fr 1fr 1fr 2fr" },
                    gap: 2,
                    alignItems: "start",
                }}
            >
                {textField("iue", "IUE", "2-12345/2024")}
                {textField("nro_archivo", "Nro. de archivo", "Número de archivo")}
                {textField("ficha", "Ficha", "Ficha")}

                <Field label="Juzgado">
                    <BuscadorJuzgado
                        value={campos.id_juzgado}
                        onChange={(juzgado) =>
                            handleChange("id_juzgado", juzgado?.id_juzgado ?? null)
                        }
                        disabled={disabled}
                    />
                </Field>

                <Box
                    sx={{
                        display: "flex",
                        gap: 1.5,
                        justifyContent: "flex-end",
                        gridColumn: "1 / -1",
                    }}
                >
                    <Button
                        variant="outlined"
                        onClick={handleLimpiar}
                        disabled={disabled}
                        sx={{ borderRadius: 3, whiteSpace: "nowrap" }}
                    >
                        Limpiar filtros
                    </Button>

                    <Button
                        type="submit"
                        variant="contained"
                        startIcon={<SearchRoundedIcon />}
                        disabled={disabled}
                        sx={{ borderRadius: 3, boxShadow: "none" }}
                    >
                        Buscar
                    </Button>
                </Box>
            </Box>

            {error && (
                <Alert severity="error" sx={{ mt: 2 }}>
                    {error}
                </Alert>
            )}
        </Paper>
    );
}
