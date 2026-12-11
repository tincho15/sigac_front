"use client";

import { useState } from "react";
import {
    Box,
    Button,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TablePagination,
    TableRow,
    Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import { CardHeader, cardSx, secondaryButtonSx } from "@/components/solicitudes/SolicitudFormSections";
import ExpedienteFila, { COLUMNAS } from "@/components/transferencias/ExpedienteFila";
import type {
    CampoExpediente,
    ErroresFila,
    FilaExpediente,
} from "@/lib/transferencias/transferenciaForm";

const FILAS_POR_PAGINA = 50;

type ExpedientesCardProps = {
    filas: FilaExpediente[];
    errores: Map<number, ErroresFila>;
    errorGeneral?: string;
    disabled: boolean;
    onChange: (key: number, campo: CampoExpediente, value: string) => void;
    onAgregar: () => void;
    onQuitar: (key: number) => void;
};

// Un relacionado puede traer cientos de expedientes: se muestran por páginas, con un
// filtro para ir directo a los que necesitan atención
export default function ExpedientesCard({
    filas,
    errores,
    errorGeneral,
    disabled,
    onChange,
    onAgregar,
    onQuitar,
}: ExpedientesCardProps) {
    const [pagina, setPagina] = useState(0);
    // Filas que muestra el filtro, o null sin filtro. Se fijan al activarlo: si no, una
    // fila desaparecería mientras se la está corrigiendo
    const [filtradas, setFiltradas] = useState<Set<number> | null>(null);

    const tieneError = (fila: FilaExpediente) =>
        errores.has(fila.key) || fila.erroresServidor.length > 0;
    const conError = filas.filter(tieneError).length;
    const aRevisar = filas.filter((fila) => tieneError(fila) || fila.avisos.length > 0);

    const visibles = filas
        .map((fila, indice) => ({ fila, numero: indice + 1 }))
        .filter(({ fila }) => !filtradas || filtradas.has(fila.key));
    // Al quitar filas puede dejar de existir la última página
    const paginaActual = Math.min(
        pagina,
        Math.max(0, Math.ceil(visibles.length / FILAS_POR_PAGINA) - 1)
    );
    const inicio = paginaActual * FILAS_POR_PAGINA;

    const alternarFiltro = () => {
        setFiltradas(filtradas ? null : new Set(aRevisar.map(({ key }) => key)));
        setPagina(0);
    };

    const agregar = () => {
        setFiltradas(null);
        // La fila nueva queda al final
        setPagina(Math.floor(filas.length / FILAS_POR_PAGINA));
        onAgregar();
    };

    return (
        <Paper elevation={0} sx={cardSx}>
            <CardHeader
                icon={<FolderOpenRoundedIcon sx={{ fontSize: 25 }} />}
                title={`Expedientes (${filas.length})`}
                description={
                    aRevisar.length === 0
                        ? "No hay expedientes marcados para revisar."
                        : `Para revisar: ${aRevisar.length}. Con errores: ${conError}.`
                }
                action={
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
                        {(filtradas || aRevisar.length > 0) && (
                            <Button variant="outlined" onClick={alternarFiltro} sx={secondaryButtonSx}>
                                {filtradas ? "Ver todos" : "Ver solo los marcados"}
                            </Button>
                        )}
                        <Button
                            variant="outlined"
                            startIcon={<AddRoundedIcon />}
                            disabled={disabled}
                            onClick={agregar}
                            sx={secondaryButtonSx}
                        >
                            Agregar expediente
                        </Button>
                    </Box>
                }
            />

            {errorGeneral && (
                <Typography sx={{ color: "#D32F2F", fontSize: "0.85rem", px: 4, py: 2 }}>
                    {errorGeneral}
                </Typography>
            )}

            <TableContainer>
                <Table size="small" sx={{ minWidth: 900, tableLayout: "fixed" }}>
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ width: 56 }}>#</TableCell>
                            {COLUMNAS.map(({ campo, label, width }) => (
                                <TableCell key={campo} sx={{ width, fontWeight: 700 }}>
                                    {label}
                                </TableCell>
                            ))}
                            <TableCell sx={{ width: 115, fontWeight: 700 }}>Estado</TableCell>
                            <TableCell sx={{ width: 60 }} />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {visibles.slice(inicio, inicio + FILAS_POR_PAGINA).map(({ fila, numero }) => (
                            <ExpedienteFila
                                key={fila.key}
                                fila={fila}
                                numero={numero}
                                errores={errores.get(fila.key)}
                                disabled={disabled}
                                onChange={onChange}
                                onQuitar={onQuitar}
                            />
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>

            {visibles.length > FILAS_POR_PAGINA && (
                <TablePagination
                    component="div"
                    count={visibles.length}
                    page={paginaActual}
                    onPageChange={(_, nueva) => setPagina(nueva)}
                    rowsPerPage={FILAS_POR_PAGINA}
                    rowsPerPageOptions={[]}
                    labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
                    getItemAriaLabel={(tipo) =>
                        tipo === "next" ? "Página siguiente" : "Página anterior"
                    }
                />
            )}
        </Paper>
    );
}
