"use client";

import { useLayoutEffect, useState, type FormEvent } from "react";
import { Alert, Box, Button, Paper, TextField, Typography } from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import Field from "@/components/solicitudes/FormField";
import { IUE_PATTERN, SOLICITUD_LIMITS } from "@/config/solicitudes";
import type { FiltrosSolicitudes } from "@/services/solicitudes/solicitudService";

type Campos = {
    iue: string;
    nro_archivo: string;
    id_juzgado: string;
};

type Errores = Partial<Record<keyof Campos | "general", string>>;

const CAMPOS_VACIOS: Campos = { iue: "", nro_archivo: "", id_juzgado: "" };

// Mensaje del CU-14 (caso de error 3.1)
const SIN_DATOS = "Debe completar los datos";

function validar(campos: Campos): Errores {
    const errores: Errores = {};
    const iue = campos.iue.replace(/\s+/g, "");
    const nroArchivo = campos.nro_archivo.trim();
    const juzgado = campos.id_juzgado.trim();

    if (!iue && !nroArchivo && !juzgado) {
        errores.general = SIN_DATOS;
        return errores;
    }

    if (iue && !IUE_PATTERN.test(iue)) {
        errores.iue = "Formato sede-numero/año (p. ej. 2-12345/2024)";
    }
    if (nroArchivo.length > SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH) {
        errores.nro_archivo = `Hasta ${SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH} caracteres`;
    }
    if (juzgado && !/^[1-9]\d{0,9}$/.test(juzgado)) {
        errores.id_juzgado = "Debe ser un número entero positivo";
    }

    return errores;
}

function toFiltros(campos: Campos): FiltrosSolicitudes {
    const iue = campos.iue.replace(/\s+/g, "");
    const nroArchivo = campos.nro_archivo.trim();
    const juzgado = campos.id_juzgado.trim();

    return {
        ...(iue && { iue }),
        ...(nroArchivo && { nro_archivo: nroArchivo }),
        ...(juzgado && { id_juzgado: Number(juzgado) }),
    };
}

type SolicitudesFiltrosProps = {
    disabled?: boolean;
    onBuscar: (filtros: FiltrosSolicitudes) => void;
    onLimpiar: () => void;
};

// Panel de filtros del listado de solicitudes. Por ahora incluye la búsqueda
// por expediente (CU-14): IUE, número de archivo y juzgado, combinables.
// Las solicitudes que puede ver cada usuario las sigue limitando el backend.
export default function SolicitudesFiltros({
    disabled = false,
    onBuscar,
    onLimpiar,
}: SolicitudesFiltrosProps) {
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

    const handleChange = (campo: keyof Campos, valor: string) => {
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
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(3, 1fr) auto" },
                    gap: 2,
                    alignItems: "start",
                }}
            >
                <Field label="IUE">
                    <TextField
                        size="small"
                        fullWidth
                        disabled={disabled}
                        value={campos.iue}
                        onChange={(e) => handleChange("iue", e.target.value)}
                        error={!!errores.iue}
                        helperText={errores.iue}
                        placeholder="2-12345/2024"
                    />
                </Field>

                <Field label="Nro. de archivo">
                    <TextField
                        size="small"
                        fullWidth
                        disabled={disabled}
                        value={campos.nro_archivo}
                        onChange={(e) => handleChange("nro_archivo", e.target.value)}
                        error={!!errores.nro_archivo}
                        helperText={errores.nro_archivo}
                        placeholder="Número de archivo"
                        slotProps={{
                            htmlInput: { maxLength: SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH },
                        }}
                    />
                </Field>

                {/* TODO: reemplazar por un selector cuando el gateway exponga el catálogo de juzgados */}
                <Field label="Juzgado (ID)">
                    <TextField
                        size="small"
                        fullWidth
                        disabled={disabled}
                        value={campos.id_juzgado}
                        onChange={(e) => handleChange("id_juzgado", e.target.value)}
                        error={!!errores.id_juzgado}
                        helperText={errores.id_juzgado}
                        placeholder="ID del juzgado"
                        slotProps={{ htmlInput: { inputMode: "numeric", pattern: "[0-9]*" } }}
                    />
                </Field>

                <Box
                    sx={{
                        display: "flex",
                        gap: 1.5,
                        alignSelf: { md: "end" },
                        justifyContent: { xs: "flex-end", md: "flex-start" },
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

            {/* Mismo estilo que los errores del login */}
            {errores.general && (
                <Alert severity="error" sx={{ mt: 2 }}>
                    {errores.general}
                </Alert>
            )}
        </Paper>
    );
}
