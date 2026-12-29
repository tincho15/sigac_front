"use client";

import { Alert, AlertTitle, Box, Button, Typography } from "@mui/material";
import BuscadorJuzgado from "@/components/juzgados/BuscadorJuzgado";
import { describirJuzgado } from "@/lib/juzgados";
import type { JuzgadoPorElegir } from "@/lib/solicitudes/extraccion";

type JuzgadosPorElegirProps = {
    juzgados: JuzgadoPorElegir[];
    disabled: boolean;
    onElegir: (texto: string | null, idJuzgado: number) => void;
};

const expedientes = (cantidad: number) =>
    cantidad === 1 ? "1 expediente" : `${cantidad} expedientes`;

// Juzgados del documento que no coinciden con uno registrado (CU-07). Se eligen una
// vez y se aplican a todos sus expedientes que todavía no tienen juzgado
export default function JuzgadosPorElegir({ juzgados, disabled, onElegir }: JuzgadosPorElegirProps) {
    return (
        <>
            {juzgados.map(({ texto, sugeridos, cantidad }) => (
                <Alert key={texto ?? ""} severity="warning">
                    <AlertTitle>
                        {texto
                            ? `No se identificó el juzgado «${texto}»`
                            : "El documento no indica el juzgado"}
                    </AlertTitle>
                    Elija el que corresponde: se completa en {cantidad === 1 ? "el" : "los"}{" "}
                    {expedientes(cantidad)} sin juzgado.
                    {sugeridos.length > 0 && (
                        <Box
                            role="group"
                            aria-label="Juzgados sugeridos"
                            sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.5 }}
                        >
                            {sugeridos.map((juzgado) => (
                                <Button
                                    key={juzgado.id_juzgado}
                                    size="small"
                                    variant="outlined"
                                    color="inherit"
                                    disabled={disabled}
                                    onClick={() => onElegir(texto, juzgado.id_juzgado)}
                                    sx={{ borderRadius: 2, textAlign: "left" }}
                                >
                                    {describirJuzgado(juzgado)}
                                </Button>
                            ))}
                        </Box>
                    )}
                    <Box sx={{ mt: 1.5, maxWidth: 480 }}>
                        <Typography sx={{ fontSize: "0.85rem", mb: 0.5 }}>
                            {sugeridos.length > 0 ? "¿Es otro? Búsquelo:" : "Búsquelo por su nombre:"}
                        </Typography>
                        <BuscadorJuzgado
                            value={null}
                            disabled={disabled}
                            onChange={(juzgado) => {
                                if (juzgado) onElegir(texto, juzgado.id_juzgado);
                            }}
                        />
                    </Box>
                </Alert>
            ))}
        </>
    );
}
