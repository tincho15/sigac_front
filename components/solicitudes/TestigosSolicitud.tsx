"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    GlobalStyles,
    IconButton,
    Paper,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import PrintRoundedIcon from "@mui/icons-material/PrintRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import useTestigos from "@/hooks/useTestigos";
import { solicitudPath } from "@/config/solicitudes";
import type {
    TestigoCampo,
    TestigoEditable,
    UbicacionCampo,
    UbicacionEditable,
} from "@/types/testigo";

const orDash = (value: string) => (value.trim() ? value : "—");

const UBICACION_COLUMNAS: { campo: UbicacionCampo; label: string }[] = [
    { campo: "localizacion", label: "Localización" },
    { campo: "sector", label: "Sector" },
    { campo: "materia", label: "Materia" },
    { campo: "observaciones", label: "Observaciones" },
];

// Hoja A4 vertical: cada testigo ocupa una página
const printStyles = (
    <GlobalStyles
        styles={{
            "@page": { size: "A4 portrait", margin: "15mm" },
            "@media print": {
                "html, body": { background: "#fff !important" },
            },
        }}
    />
);

// Testigos de una solicitud En Proceso: se generan al entrar a la página, se
// corrigen acá y se imprimen. Las correcciones no se guardan en el sistema.
export default function TestigosSolicitud() {
    const { id } = useParams<{ id: string }>();
    const {
        testigos,
        status,
        error,
        reload,
        changeCampo,
        changeUbicacion,
        addUbicacion,
        removeUbicacion,
        resetTestigo,
        isModified,
    } = useTestigos(id);

    const detallePath = solicitudPath(id);
    const canPrint = status === "ready" && testigos.length > 0;

    return (
        <>
            {printStyles}

            {/* Editor: solo en pantalla */}
            <Box
                sx={{
                    maxWidth: 980,
                    mx: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: 3,
                    "@media print": { display: "none" },
                }}
            >
                <Box>
                    <Button component={Link} href={detallePath} startIcon={<ArrowBackIcon />}>
                        Volver al detalle
                    </Button>
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                    <Typography
                        variant="h5"
                        component="h1"
                        sx={{ fontWeight: 700, color: "primary.main" }}
                    >
                        Testigos de la solicitud #{id}
                    </Typography>

                    <Button
                        variant="contained"
                        startIcon={<PrintRoundedIcon />}
                        disabled={!canPrint}
                        onClick={() => window.print()}
                        sx={{ ml: "auto", borderRadius: 3, boxShadow: "none" }}
                    >
                        Imprimir
                    </Button>
                </Box>

                {status === "loading" && (
                    <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                        <CircularProgress />
                    </Box>
                )}

                {status === "invalid" && (
                    <Alert severity="warning">El identificador de la solicitud no es válido.</Alert>
                )}

                {status === "not-found" && (
                    <Alert severity="info">La solicitud #{id} no existe.</Alert>
                )}

                {status === "forbidden" && (
                    <Alert severity="warning">
                        No tenés permisos para generar los testigos de esta solicitud. Solo podés
                        generarlos para las solicitudes que tenés asignadas.
                    </Alert>
                )}

                {status === "not-in-process" && (
                    <Alert severity="info">
                        Solo se pueden generar testigos de una solicitud En Proceso. Cambiá su
                        estado para generarlos.
                    </Alert>
                )}

                {status === "error" && (
                    <Alert
                        severity="error"
                        action={
                            <Button color="inherit" size="small" onClick={() => void reload()}>
                                Reintentar
                            </Button>
                        }
                    >
                        {error || "No se pudieron generar los testigos."}
                    </Alert>
                )}

                {status === "ready" && testigos.length === 0 && (
                    <Alert severity="info">
                        La solicitud no tiene expedientes: no hay testigos para generar.
                    </Alert>
                )}

                {canPrint && (
                    <>
                        <Alert severity="info">
                            Se generó un testigo por cada expediente ({testigos.length}). Revisá los
                            datos y corregí lo que haga falta antes de imprimir: cada testigo se
                            imprime en una hoja A4. Las correcciones valen solo para esta impresión,
                            no se guardan en la solicitud.
                        </Alert>

                        {testigos.map((testigo, index) => (
                            <TestigoEditor
                                key={testigo.key}
                                testigo={testigo}
                                titulo={`Testigo ${index + 1} de ${testigos.length}`}
                                modified={isModified(testigo)}
                                onChange={(campo, value) => changeCampo(testigo.key, campo, value)}
                                onUbicacionChange={(ubicacionKey, campo, value) =>
                                    changeUbicacion(testigo.key, ubicacionKey, campo, value)
                                }
                                onAddUbicacion={() => addUbicacion(testigo.key)}
                                onRemoveUbicacion={(ubicacionKey) =>
                                    removeUbicacion(testigo.key, ubicacionKey)
                                }
                                onReset={() => resetTestigo(testigo.key)}
                            />
                        ))}
                    </>
                )}
            </Box>

            {/* Hojas a imprimir: solo en la impresión */}
            {canPrint && (
                <Box sx={{ display: "none", "@media print": { display: "block" } }}>
                    {testigos.map((testigo, index) => (
                        <TestigoHoja
                            key={testigo.key}
                            testigo={testigo}
                            last={index === testigos.length - 1}
                        />
                    ))}
                </Box>
            )}
        </>
    );
}

type TestigoEditorProps = {
    testigo: TestigoEditable;
    titulo: string;
    modified: boolean;
    onChange: (campo: TestigoCampo, value: string) => void;
    onUbicacionChange: (ubicacionKey: string, campo: UbicacionCampo, value: string) => void;
    onAddUbicacion: () => void;
    onRemoveUbicacion: (ubicacionKey: string) => void;
    onReset: () => void;
};

function TestigoEditor({
    testigo,
    titulo,
    modified,
    onChange,
    onUbicacionChange,
    onAddUbicacion,
    onRemoveUbicacion,
    onReset,
}: TestigoEditorProps) {
    const field = (campo: TestigoCampo, label: string, multiline = false) => (
        <TextField
            label={label}
            value={testigo[campo]}
            onChange={(event) => onChange(campo, event.target.value)}
            size="small"
            fullWidth
            multiline={multiline}
            minRows={multiline ? 2 : undefined}
        />
    );

    return (
        <Paper
            component="section"
            variant="outlined"
            sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, display: "flex", flexDirection: "column", gap: 2.5 }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                <Typography variant="h6" component="h2" sx={{ fontSize: "1rem", fontWeight: 700 }}>
                    {titulo}
                </Typography>

                {modified && (
                    <Button
                        size="small"
                        startIcon={<RestartAltRoundedIcon />}
                        onClick={onReset}
                        sx={{ ml: "auto" }}
                    >
                        Restablecer
                    </Button>
                )}
            </Box>

            <Grupo titulo="Expediente">
                <Campos columnas={3}>
                    {field("iue", "IUE")}
                    {field("ficha", "Ficha")}
                    {field("nro_archivo", "Nº archivo")}
                </Campos>
                {field("juzgado", "Juzgado")}
            </Grupo>

            <Grupo titulo={`Ubicaciones (${testigo.ubicaciones.length})`}>
                {testigo.ubicaciones.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                        No hay ubicaciones registradas para el juzgado y el año de archivo de este
                        expediente. Si la conocés, agregala a mano.
                    </Typography>
                ) : (
                    <Typography variant="body2" color="text.secondary">
                        Son todas las del juzgado para el año de archivo. Quitá las que no
                        correspondan a este expediente.
                    </Typography>
                )}

                {testigo.ubicaciones.map((ubicacion, index) => (
                    <UbicacionRow
                        key={ubicacion.key}
                        ubicacion={ubicacion}
                        numero={index + 1}
                        onChange={(campo, value) => onUbicacionChange(ubicacion.key, campo, value)}
                        onRemove={() => onRemoveUbicacion(ubicacion.key)}
                    />
                ))}

                <Box>
                    <Button size="small" startIcon={<AddRoundedIcon />} onClick={onAddUbicacion}>
                        Agregar ubicación
                    </Button>
                </Box>
            </Grupo>

            <Grupo titulo="Solicitud">
                <Campos columnas={4}>
                    {field("nro_solicitud", "Nº de solicitud")}
                    {field("tipo", "Tipo")}
                    {field("origen", "Origen")}
                    {field("fecha_solicitud", "Fecha de inicio")}
                </Campos>
            </Grupo>

            <Grupo titulo="Fecha, funcionario y observaciones">
                <Campos columnas={2}>
                    {field("fecha_generacion", "Fecha")}
                    {field("generado_por", "Funcionario que retira")}
                </Campos>
                {field("observaciones", "Observaciones (en blanco deja el espacio para escribir a mano)", true)}
            </Grupo>
        </Paper>
    );
}

type UbicacionRowProps = {
    ubicacion: UbicacionEditable;
    numero: number;
    onChange: (campo: UbicacionCampo, value: string) => void;
    onRemove: () => void;
};

function UbicacionRow({ ubicacion, numero, onChange, onRemove }: UbicacionRowProps) {
    return (
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <Box
                sx={{
                    flex: 1,
                    minWidth: 0,
                    display: "grid",
                    gap: 1.5,
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr 2fr" },
                }}
            >
                {UBICACION_COLUMNAS.map(({ campo, label }) => (
                    <TextField
                        key={campo}
                        label={label}
                        value={ubicacion[campo]}
                        onChange={(event) => onChange(campo, event.target.value)}
                        size="small"
                        fullWidth
                    />
                ))}
            </Box>

            <Tooltip title="Quitar ubicación">
                <IconButton aria-label={`Quitar ubicación ${numero}`} onClick={onRemove}>
                    <DeleteOutlineRoundedIcon />
                </IconButton>
            </Tooltip>
        </Box>
    );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Typography variant="subtitle2" color="text.secondary">
                {titulo}
            </Typography>
            {children}
        </Box>
    );
}

function Campos({ columnas, children }: { columnas: number; children: React.ReactNode }) {
    return (
        <Box
            sx={{
                display: "grid",
                gap: 1.5,
                gridTemplateColumns: { xs: "1fr", sm: `repeat(${columnas}, 1fr)` },
            }}
        >
            {children}
        </Box>
    );
}

// Une las partes que tienen contenido; "—" si no queda ninguna
const joinPartes = (partes: string[], separador: string) =>
    partes.map((parte) => parte.trim()).filter(Boolean).join(separador) || "—";

// Hoja impresa de un testigo: título y una línea por dato, todo centrado.
// Solo texto negro sobre blanco: se imprime igual en cualquier impresora y sin
// depender de los colores de fondo del navegador.
function TestigoHoja({ testigo, last }: { testigo: TestigoEditable; last: boolean }) {
    const solicitud = joinPartes(
        [
            testigo.nro_solicitud.trim() ? `Nº ${testigo.nro_solicitud}` : "",
            testigo.tipo,
            testigo.origen,
            testigo.fecha_solicitud,
        ],
        " · "
    );

    const conEtiqueta = (etiqueta: string, value: string) =>
        value.trim() ? `${etiqueta} ${value.trim()}` : "";

    const resumen = joinPartes(
        [
            "DESARCHIVO",
            conEtiqueta("Solicitud Nº", testigo.nro_solicitud),
            conEtiqueta("IUE", testigo.iue),
            conEtiqueta("Ficha", testigo.ficha),
            conEtiqueta("Nº archivo", testigo.nro_archivo),
            testigo.fecha_generacion,
        ],
        "   ·   "
    );

    return (
        <Box
            component="article"
            sx={{
                color: "#000",
                fontFamily: "Arial, Helvetica, sans-serif",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                gap: "8mm",
                breakAfter: last ? "auto" : "page",
                // Lugar para la franja lateral, que ocupa casi todo el alto de la hoja
                position: "relative",
                pr: "22mm",
                minHeight: "250mm",
            }}
        >
            {/* Resumen girado 90°: se lee de abajo hacia arriba con el testigo de costado */}
            <Box
                sx={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    right: 0,
                    minWidth: "14mm",
                    borderLeft: "2px solid #000",
                    pl: "3mm",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <Box
                    sx={{
                        writingMode: "vertical-rl",
                        transform: "rotate(180deg)",
                        maxHeight: "100%",
                        fontSize: "14pt",
                        fontWeight: 700,
                        lineHeight: 1.3,
                        wordBreak: "break-word",
                    }}
                >
                    {resumen}
                </Box>
            </Box>

            <Box
                component="h1"
                sx={{
                    m: 0,
                    pb: "4mm",
                    borderBottom: "3px solid #000",
                    fontSize: "40pt",
                    fontWeight: 700,
                    lineHeight: 1,
                    letterSpacing: "3pt",
                }}
            >
                DESARCHIVO
            </Box>

            <Linea label="FECHA">{orDash(testigo.fecha_generacion)}</Linea>

            <Linea label="IUE / Ficha">{joinPartes([testigo.iue, testigo.ficha], " / ")}</Linea>

            <Linea label="Juzgado">{orDash(testigo.juzgado)}</Linea>

            <Linea label="Nro de archivo">{orDash(testigo.nro_archivo)}</Linea>

            <Linea label="Ubicación">
                {testigo.ubicaciones.length === 0
                    ? "—"
                    : testigo.ubicaciones.map((ubicacion) => (
                        <Box key={ubicacion.key}>
                            {joinPartes(
                                [
                                    ubicacion.localizacion,
                                    ubicacion.sector,
                                    ubicacion.materia,
                                    ubicacion.observaciones,
                                ],
                                " · "
                            )}
                        </Box>
                    ))}
            </Linea>

            <Linea label="Datos de solicitud">{solicitud}</Linea>

            <Linea label="Funcionario que retira">{orDash(testigo.generado_por)}</Linea>

            {/* Sin texto queda el recuadro en blanco para escribir a mano */}
            <Linea label="Observaciones">
                <Box
                    sx={{
                        minHeight: "32mm",
                        border: "1px solid #000",
                        p: "3mm",
                        fontSize: "14pt",
                        fontWeight: 400,
                        whiteSpace: "pre-wrap",
                    }}
                >
                    {testigo.observaciones}
                </Box>
            </Linea>
        </Box>
    );
}

// Línea del testigo: etiqueta y, debajo, el valor en grande
function Linea({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <Box sx={{ breakInside: "avoid" }}>
            <Box sx={{ fontSize: "12pt", textTransform: "uppercase", letterSpacing: "1pt", mb: "1mm" }}>
                {label}:
            </Box>
            <Box sx={{ fontSize: "20pt", fontWeight: 700, lineHeight: 1.25, wordBreak: "break-word" }}>
                {children}
            </Box>
        </Box>
    );
}
