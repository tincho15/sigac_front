"use client";

import { useRef } from "react";
import { Alert, AlertTitle, Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { cardSx, secondaryButtonSx } from "@/components/solicitudes/SolicitudFormSections";
import { DOCUMENTO_EXTENSIONES, FOTO_EXTENSIONES } from "@/config/solicitudes";

type BotonesProps = {
    disabled: boolean;
    onArchivos: (archivos: File[]) => void;
};

// Botones para cargar la solicitud desde sus fotos o desde un PDF u ODT (CU-07)
export function BotonesCargaDocumento({ disabled, onArchivos }: BotonesProps) {
    const fotosRef = useRef<HTMLInputElement>(null);
    const documentoRef = useRef<HTMLInputElement>(null);

    const recibir = (input: HTMLInputElement) => {
        onArchivos(Array.from(input.files ?? []));
        // Permite volver a elegir los mismos archivos
        input.value = "";
    };

    return (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
            <Button
                variant="outlined"
                startIcon={<PhotoCameraRoundedIcon />}
                disabled={disabled}
                onClick={() => fotosRef.current?.click()}
                sx={secondaryButtonSx}
            >
                Cargar por foto
            </Button>

            <Button
                variant="outlined"
                startIcon={<PictureAsPdfRoundedIcon />}
                disabled={disabled}
                onClick={() => documentoRef.current?.click()}
                sx={secondaryButtonSx}
            >
                Cargar por PDF u ODT
            </Button>

            {/* Una foto por hoja del formulario */}
            <input
                ref={fotosRef}
                type="file"
                hidden
                multiple
                accept={FOTO_EXTENSIONES.join(",")}
                aria-label="Fotos de la solicitud"
                onChange={(event) => recibir(event.target)}
            />
            <input
                ref={documentoRef}
                type="file"
                hidden
                accept={DOCUMENTO_EXTENSIONES.join(",")}
                aria-label="Documento de la solicitud"
                onChange={(event) => recibir(event.target)}
            />
        </Box>
    );
}

type EstadoProps = {
    leyendo: boolean;
    error: string;
    pendiente: boolean;
    avisos: { errores: string[]; advertencias: string[] } | null;
    onCancelar: () => void;
    onConfirmar: () => void;
    onDescartar: () => void;
    onCerrarError: () => void;
    onCerrarAvisos: () => void;
};

function Lista({ items }: { items: string[] }) {
    return (
        <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
            {items.map((item) => (
                <li key={item}>{item}</li>
            ))}
        </Box>
    );
}

// Estado de la lectura del documento: en curso, con error o lo que conviene revisar
export function EstadoCargaDocumento({
    leyendo,
    error,
    pendiente,
    avisos,
    onCancelar,
    onConfirmar,
    onDescartar,
    onCerrarError,
    onCerrarAvisos,
}: EstadoProps) {
    return (
        <>
            {leyendo && (
                <Paper
                    elevation={0}
                    sx={{
                        ...cardSx,
                        p: { xs: 2.5, md: 3 },
                        display: "flex",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 2,
                    }}
                >
                    <CircularProgress size={28} />
                    <Box sx={{ flex: 1, minWidth: 200 }}>
                        <Typography role="status" sx={{ color: "#263445", fontWeight: 600 }}>
                            Leyendo el documento...
                        </Typography>
                        <Typography sx={{ color: "#64748B", fontSize: "0.85rem" }}>
                            Las fotos y los PDF escaneados pueden demorar hasta un minuto. Si
                            cancela, el formulario queda como estaba.
                        </Typography>
                    </Box>
                    <Button variant="outlined" onClick={onCancelar} sx={secondaryButtonSx}>
                        Cancelar lectura
                    </Button>
                </Paper>
            )}

            {error && (
                <Alert severity="error" onClose={onCerrarError}>
                    <AlertTitle>No se pudo leer el documento</AlertTitle>
                    {error}
                </Alert>
            )}

            {avisos && (
                <Alert severity="info" onClose={onCerrarAvisos}>
                    <AlertTitle>Se completó el formulario con los datos del documento</AlertTitle>
                    Compárelos con el original antes de guardar: una lectura puede tener errores.
                    {avisos.errores.length > 0 && (
                        <Box sx={{ mt: 1.5 }}>
                            <Typography sx={{ fontWeight: 700, fontSize: "0.875rem" }}>
                                Para completar o corregir
                            </Typography>
                            <Lista items={avisos.errores} />
                        </Box>
                    )}
                    {avisos.advertencias.length > 0 && (
                        <Box sx={{ mt: 1.5 }}>
                            <Typography sx={{ fontWeight: 700, fontSize: "0.875rem" }}>
                                Para revisar
                            </Typography>
                            <Lista items={avisos.advertencias} />
                        </Box>
                    )}
                </Alert>
            )}

            <ConfirmDialog
                open={pendiente}
                title="¿Reemplazar los datos?"
                description="El formulario ya tiene datos. Si continúa, se reemplazan por los del documento. Si no, queda como está."
                icon={<SwapHorizRoundedIcon sx={{ fontSize: 23 }} />}
                confirmText="Reemplazar"
                cancelText="Conservar"
                onConfirm={onConfirmar}
                onCancel={onDescartar}
            />
        </>
    );
}
