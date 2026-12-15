"use client";

import { useLayoutEffect, useState, type FormEvent } from "react";
import {
    Alert,
    Box,
    Button,
    MenuItem,
    Paper,
    TextField,
    Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import Field from "@/components/solicitudes/FormField";
import { ESTADOS_SOLICITUD } from "@/config/estados";
import { IUE_PATTERN, SOLICITUD_LIMITS } from "@/config/solicitudes";
import type { FiltrosSolicitudes } from "@/services/solicitudes/solicitudService";

type Campos = {
    id_solicitud: string;
    iue: string;
    nro_archivo: string;
    id_juzgado: number | null;
    // Fechas tal como las devuelve el campo de fecha: YYYY-MM-DD o vacío
    fecha_desde: string;
    fecha_hasta: string;
    estados: number[];
};

type CampoTexto = Exclude<keyof Campos, "id_juzgado" | "estados">;

type Errores = Partial<Record<keyof Campos | "general", string>>;

const CAMPOS_VACIOS: Campos = {
    id_solicitud: "",
    iue: "",
    nro_archivo: "",
    id_juzgado: null,
    fecha_desde: "",
    fecha_hasta: "",
    estados: [],
};

// Mensaje del CU-14 (caso de error 3.1)
const SIN_DATOS = "Debe completar los datos";

const ID_PATTERN = /^[1-9]\d{0,9}$/;

function validar(campos: Campos): Errores {
    const errores: Errores = {};
    const idSolicitud = campos.id_solicitud.trim();
    const iue = campos.iue.replace(/\s+/g, "");
    const nroArchivo = campos.nro_archivo.trim();
    const { id_juzgado, fecha_desde, fecha_hasta, estados } = campos;

    if (
        !idSolicitud && !iue && !nroArchivo && id_juzgado === null &&
        !fecha_desde && !fecha_hasta && estados.length === 0
    ) {
        errores.general = SIN_DATOS;
        return errores;
    }

    if (idSolicitud && !ID_PATTERN.test(idSolicitud)) {
        errores.id_solicitud = "Debe ser un número entero positivo";
    }
    if (iue && !IUE_PATTERN.test(iue)) {
        errores.iue = "Formato sede-numero/año (p. ej. 2-12345/2024)";
    }
    if (nroArchivo.length > SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH) {
        errores.nro_archivo = `Hasta ${SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH} caracteres`;
    }
    // Las fechas YYYY-MM-DD se pueden comparar como texto
    if (fecha_desde && fecha_hasta && fecha_hasta < fecha_desde) {
        errores.fecha_hasta = "No puede ser anterior a la fecha desde";
    }

    return errores;
}

function toFiltros(campos: Campos): FiltrosSolicitudes {
    const idSolicitud = campos.id_solicitud.trim();
    const iue = campos.iue.replace(/\s+/g, "");
    const nroArchivo = campos.nro_archivo.trim();

    return {
        ...(idSolicitud && { id_solicitud: Number(idSolicitud) }),
        ...(campos.estados.length > 0 && { id_estado: campos.estados }),
        ...(campos.fecha_desde && { fecha_desde: campos.fecha_desde }),
        ...(campos.fecha_hasta && { fecha_hasta: campos.fecha_hasta }),
        ...(iue && { iue }),
        ...(nroArchivo && { nro_archivo: nroArchivo }),
        ...(campos.id_juzgado !== null && { id_juzgado: campos.id_juzgado }),
    };
}

function nombresEstados(ids: number[]) {
    return ESTADOS_SOLICITUD.filter((estado) => ids.includes(estado.id_estado))
        .map((estado) => estado.nombre)
        .join(", ");
}

type SolicitudesFiltrosProps = {
    disabled?: boolean;
    onBuscar: (filtros: FiltrosSolicitudes) => void;
    onLimpiar: () => void;
};

// Panel de filtros del listado de solicitudes: número, estado y rango de fechas
// (CU-17) y búsqueda por expediente (CU-14): IUE, número de archivo y juzgado.
// Los filtros se combinan; las solicitudes que puede ver cada usuario las sigue
// limitando el backend.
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

    const textField = (
        campo: CampoTexto,
        label: string,
        placeholder: string,
        extra: { numeric?: boolean; maxLength?: number } = {}
    ) => (
        <Field label={label}>
            <TextField
                size="small"
                fullWidth
                disabled={disabled}
                value={campos[campo]}
                onChange={(e) => handleChange(campo, e.target.value)}
                error={!!errores[campo]}
                helperText={errores[campo]}
                placeholder={placeholder}
                slotProps={{
                    htmlInput: extra.numeric
                        ? { inputMode: "numeric", pattern: "[0-9]*" }
                        : { maxLength: extra.maxLength },
                }}
            />
        </Field>
    );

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
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" },
                    gap: 2,
                    alignItems: "start",
                }}
            >
                {textField("id_solicitud", "Nro. de solicitud", "Número", { numeric: true })}
                {textField("iue", "IUE", "2-12345/2024")}
                {textField("nro_archivo", "Nro. de archivo", "Número de archivo", {
                    maxLength: SOLICITUD_LIMITS.EXPEDIENTE_CAMPO_MAX_LENGTH,
                })}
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

                <Field label="Estado">
                    <TextField
                        select
                        size="small"
                        fullWidth
                        disabled={disabled}
                        value={campos.estados}
                        onChange={(e) => {
                            // Con selección múltiple MUI devuelve un array (o texto si se autocompleta)
                            const valor = e.target.value as unknown as number[] | string;
                            const ids = typeof valor === "string" ? valor.split(",") : valor;
                            handleChange("estados", ids.map(Number));
                        }}
                        slotProps={{
                            select: {
                                multiple: true,
                                displayEmpty: true,
                                renderValue: (seleccionados) => {
                                    const ids = seleccionados as number[];
                                    return ids.length === 0 ? (
                                        <span style={{ color: "#94A3B8" }}>Todos los estados</span>
                                    ) : (
                                        nombresEstados(ids)
                                    );
                                },
                            },
                        }}
                    >
                        {ESTADOS_SOLICITUD.map((estado) => (
                            <MenuItem key={estado.id_estado} value={estado.id_estado}>
                                {estado.nombre}
                            </MenuItem>
                        ))}
                    </TextField>
                </Field>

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

            {/* Mismo estilo que los errores del login */}
            {errores.general && (
                <Alert severity="error" sx={{ mt: 2 }}>
                    {errores.general}
                </Alert>
            )}
        </Paper>
    );
}
