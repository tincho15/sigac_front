"use client";

import { useRef, useState } from "react";
import { Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import { CardHeader, cardSx } from "@/components/solicitudes/SolicitudFormSections";
import { ARCHIVO_EXTENSIONES, TRANSFERENCIA_LIMITS } from "@/config/transferencias";

type ArchivoCardProps = {
    leyendo: boolean;
    onArchivo: (archivo: File) => void;
};

// Primer paso: elegir o arrastrar el relacionado de transferencia
export default function ArchivoCard({ leyendo, onArchivo }: ArchivoCardProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [arrastrando, setArrastrando] = useState(false);

    const recibir = (archivo: File | undefined) => {
        if (archivo && !leyendo) onArchivo(archivo);
    };

    return (
        <Paper elevation={0} sx={cardSx}>
            <CardHeader
                icon={<UploadFileRoundedIcon sx={{ fontSize: 25 }} />}
                title="Relacionado de transferencia"
                description="Se leen los datos del archivo para que los revise. No se guarda nada hasta que confirme."
            />

            <Box sx={{ p: { xs: 2.5, md: 4 } }}>
                <Box
                    onDragOver={(event) => {
                        event.preventDefault();
                        setArrastrando(true);
                    }}
                    onDragLeave={() => setArrastrando(false)}
                    onDrop={(event) => {
                        event.preventDefault();
                        setArrastrando(false);
                        recibir(event.dataTransfer.files[0]);
                    }}
                    aria-busy={leyendo}
                    sx={{
                        border: "2px dashed",
                        borderColor: arrastrando ? "primary.main" : "#C5CDD8",
                        backgroundColor: arrastrando ? "#E8F0FA" : "#F8FAFC",
                        borderRadius: 3,
                        minHeight: 220,
                        p: 3,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 2,
                        textAlign: "center",
                    }}
                >
                    {leyendo ? (
                        <>
                            <CircularProgress size={32} />
                            <Typography role="status" sx={{ color: "#263445", fontWeight: 600 }}>
                                Leyendo el archivo...
                            </Typography>
                            <Typography sx={{ color: "#64748B", fontSize: "0.85rem" }}>
                                Un PDF escaneado puede demorar hasta un minuto.
                            </Typography>
                        </>
                    ) : (
                        <>
                            <Typography sx={{ color: "#263445", fontWeight: 600 }}>
                                Arrastre el archivo hasta aquí
                            </Typography>
                            <Button
                                variant="contained"
                                onClick={() => inputRef.current?.click()}
                                sx={{ py: 1.2, px: 3, borderRadius: 3, boxShadow: "none" }}
                            >
                                Seleccionar archivo
                            </Button>
                            <Typography sx={{ color: "#64748B", fontSize: "0.85rem" }}>
                                Planilla ODS o PDF, hasta {TRANSFERENCIA_LIMITS.ARCHIVO_MAX_MB} MB.
                                Si tiene los dos, use la planilla: se lee con más precisión.
                            </Typography>
                        </>
                    )}

                    <input
                        ref={inputRef}
                        type="file"
                        hidden
                        accept={ARCHIVO_EXTENSIONES.join(",")}
                        aria-label="Archivo del relacionado"
                        onChange={(event) => {
                            recibir(event.target.files?.[0]);
                            // Permite volver a elegir el mismo archivo
                            event.target.value = "";
                        }}
                    />
                </Box>
            </Box>
        </Paper>
    );
}
