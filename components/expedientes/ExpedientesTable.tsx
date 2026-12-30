import {
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
} from "@mui/material";
import { describirJuzgado } from "@/lib/juzgados";
import type { ExpedienteListItem } from "@/types/expediente";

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

// Tabla del listado de expedientes. Es solo de consulta
export default function ExpedientesTable({ expedientes }: { expedientes: ExpedienteListItem[] }) {
    return (
        <TableContainer>
            <Table aria-label="Listado de expedientes">
                <TableHead>
                    <TableRow>
                        <TableCell sx={HEADER_CELL_SX}>IUE</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Nro. de archivo</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Ficha</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Juzgado</TableCell>
                    </TableRow>
                </TableHead>

                <TableBody>
                    {expedientes.map(({ id_expediente, iue, nro_archivo, ficha, juzgado }) => (
                        <TableRow
                            key={id_expediente}
                            hover
                            sx={{ "&:last-child td": { borderBottom: 0 } }}
                        >
                            <TableCell sx={{ ...BODY_CELL_SX, color: "#142D4E", fontWeight: 700 }}>
                                {iue || "—"}
                            </TableCell>
                            <TableCell sx={BODY_CELL_SX}>{nro_archivo || "—"}</TableCell>
                            <TableCell sx={BODY_CELL_SX}>{ficha || "—"}</TableCell>
                            <TableCell sx={BODY_CELL_SX}>{describirJuzgado(juzgado)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
