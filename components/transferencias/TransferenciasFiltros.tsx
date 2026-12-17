"use client";

import { useLayoutEffect, useState, type FormEvent } from "react";
import { Alert, Box, Button, Paper, TextField, Typography } from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import Field from "@/components/solicitudes/FormField";
import type { FiltrosTransferencias } from "@/types/transferencia";

type Campos = {
    id_juzgado: number | null;
    // Fechas tal como las devuelve el campo de fecha: YYYY-MM-DD o vacío
    fecha_desde: string;
    fecha_hasta: string;
};

type Errores = Partial<Record<keyof Campos | "general", string>>;

const CAMPOS_VACIOS: Campos = { id_juzgado: null, fecha_desde: "", fecha_hasta: "" };

function validar({ id_juzgado, fecha_desde, fecha_hasta }: Campos): Errores {
    if (id_juzgado === null && !fecha_desde && !fecha_hasta) {
        return { general: "Debe completar los datos" };
    }

    // Las fechas YYYY-MM-DD se pueden comparar como texto
    if (fecha_desde && fecha_hasta && fecha_hasta < fecha_desde) {
        return { fecha_hasta: "No puede ser anterior a la fecha desde" };
    }

    return {};
}

function toFiltros({ id_juzgado, fecha_desde, fecha_hasta }: Campos): FiltrosTransferencias {
    return {
        ...(id_juzgado !== null && { id_juzgado }),
        ...(fecha_desde && { fecha_desde }),
        ...(fecha_hasta && { fecha_hasta }),
    };
}

type TransferenciasFiltrosProps = {
    disabled?: boolean;
    onBuscar: (filtros: FiltrosTransferencias) => void;
    onLimpiar: () => void;
};

// Filtros del listado de transferencias (CU-22): juzgado y rango de fechas, combinables
export default function TransferenciasFiltros({
    disabled = false,
    onBuscar,
    onLimpiar,
}: TransferenciasFiltrosProps) {
    const [campos, setCampos] = useState<Campos>(CAMPOS_VACIOS);
    const [errores, setErrores] = useState<Errores>({});

    // Al salir del listado la página se oculta sin desmontarse (cacheComponents):
    // se vacían los campos para que coincidan con el listado sin filtrar
    useLayoutEffect(() => {
        return () => {
            setCampos(CAMPOS_VACIOS);
            setErrores({});
        };
    }, []);

    const handleChange = <K extends keyof Campos>(campo: K, valor: Campos[K]) => {
        setCampos((prev) => ({ ...prev, [campo]: valor }));
        setErrores((prev) => ({ ...prev, [campo]: undefined, general: undefined }));
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();

        const nuevosErrores = validar(campos);
        setErrores(nuevosErrores);

        if (Object.keys(nuevosErrores).length === 0) {
            onBuscar(toFiltros(campos));
        }
    };

    const handleLimpiar = () => {
        setCampos(CAMPOS_VACIOS);
        setErrores({});
        onLimpiar();
    };

    const dateField = (campo: "fecha_desde" | "fecha_hasta", label: string) => (
        <Field label={label}>
            <TextField
                type="date"
                size="small"
                fullWidth
                disabled={disabled}
                value={campos[campo]}
                onChange={(e) => handleChange(campo, e.target.value)}
                error={!!errores[campo]}
                helperText={errores[campo]}
                slotProps={{
                    htmlInput: {
                        "aria-label": label,
                        // Ayuda a elegir un rango coherente desde el calendario
                        ...(campo === "fecha_desde" && campos.fecha_hasta && { max: campos.fecha_hasta }),
                        ...(campo === "fecha_hasta" && campos.fecha_desde && { min: campos.fecha_desde }),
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
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "2fr 1fr 1fr auto" },
                    gap: 2,
                    alignItems: "start",
                }}
            >
                <Field label="Juzgado">
                    <BuscadorJuzgado
                        value={campos.id_juzgado}
                        onChange={(juzgado) =>
                            handleChange("id_juzgado", juzgado?.id_juzgado ?? null)
                        }
                        disabled={disabled}
                    />
                </Field>

                {dateField("fecha_desde", "Fecha desde")}
                {dateField("fecha_hasta", "Fecha hasta")}

                <Box
                    sx={{
                        display: "flex",
                        gap: 1.5,
                        alignSelf: { md: "end" },
                        justifyContent: "flex-end",
                        gridColumn: { sm: "1 / -1", md: "auto" },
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

            {errores.general && (
                <Alert severity="error" sx={{ mt: 2 }}>
                    {errores.general}
                </Alert>
            )}
        </Paper>
    );
}
