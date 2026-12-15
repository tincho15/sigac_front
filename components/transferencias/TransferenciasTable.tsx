import {
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import { describirJuzgado } from "@/lib/juzgados";
import type { TransferenciaListItem } from "@/types/transferencia";

const HEADER_CELL_SX = {
    color: "#34445A",
    fontSize: "0.8rem",
    fontWeight: 700,
    backgroundColor: "#F8FAFC",
    borderBottom: "1px solid #E0E6ED",
    whiteSpace: "nowrap",
};

const BODY_CELL_SX = {
    color: "#263445",
    fontSize: "0.875rem",
    borderBottom: "1px solid #E8EDF2",
};

function formatFecha(fecha: string) {
    return new Date(fecha).toLocaleDateString("es-UY", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

function formatExpedientes(cantidad: number) {
    return cantidad === 1 ? "1 expediente" : `${cantidad} expedientes`;
}

// Tabla del listado de transferencias (CU-22). Es solo de consulta
export default function TransferenciasTable({
    transferencias,
}: {
    transferencias: TransferenciaListItem[];
}) {
    return (
        <TableContainer>
            <Table aria-label="Listado de transferencias">
                <TableHead>
                    <TableRow>
                        <TableCell sx={HEADER_CELL_SX}>Transferencia</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Fecha</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Juzgado</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Recibió</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Registrada por</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Expedientes</TableCell>
                    </TableRow>
                </TableHead>

                <TableBody>
                    {transferencias.map((transferencia) => (
                        <TableRow
                            key={transferencia.id_transferencia}
                            hover
                            sx={{ "&:last-child td": { borderBottom: 0 } }}
                        >
                            <TableCell sx={BODY_CELL_SX}>
                                <Typography
                                    sx={{ color: "#142D4E", fontWeight: 700, fontSize: "0.9rem" }}
                                >
                                    #{transferencia.id_transferencia}
                                </Typography>
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                {formatFecha(transferencia.fecha)}
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                {describirJuzgado(transferencia.juzgado)}
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                {transferencia.usuario_receptor}
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                {transferencia.registrada_por.nombre}
                            </TableCell>

                            <TableCell sx={{ ...BODY_CELL_SX, whiteSpace: "nowrap" }}>
                                {formatExpedientes(transferencia.cantidad_expedientes)}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
