import {
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
} from "@mui/material";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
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

type ExpedientesTableProps = {
    expedientes: ExpedienteListItem[];
    // Si no se indica, la tabla es solo de consulta
    onEditar?: (expediente: ExpedienteListItem) => void;
};

// Tabla del listado de expedientes
export default function ExpedientesTable({ expedientes, onEditar }: ExpedientesTableProps) {
    return (
        <TableContainer>
            <Table aria-label="Listado de expedientes">
                <TableHead>
                    <TableRow>
                        <TableCell sx={HEADER_CELL_SX}>IUE</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Nro. de archivo</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Ficha</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Juzgado</TableCell>
                        {onEditar && (
                            <TableCell sx={{ ...HEADER_CELL_SX, textAlign: "right" }}>
                                Acciones
                            </TableCell>
                        )}
                    </TableRow>
                </TableHead>

                <TableBody>
                    {expedientes.map((expediente) => (
                        <TableRow
                            key={expediente.id_expediente}
                            hover
                            sx={{ "&:last-child td": { borderBottom: 0 } }}
                        >
                            <TableCell sx={{ ...BODY_CELL_SX, color: "#142D4E", fontWeight: 700 }}>
                                {expediente.iue || "—"}
                            </TableCell>
                            <TableCell sx={BODY_CELL_SX}>{expediente.nro_archivo || "—"}</TableCell>
                            <TableCell sx={BODY_CELL_SX}>{expediente.ficha || "—"}</TableCell>
                            <TableCell sx={BODY_CELL_SX}>
                                {describirJuzgado(expediente.juzgado)}
                            </TableCell>
                            {onEditar && (
                                <TableCell sx={{ ...BODY_CELL_SX, textAlign: "right" }}>
                                    <Button
                                        size="small"
                                        startIcon={<EditRoundedIcon />}
                                        onClick={() => onEditar(expediente)}
                                        aria-label={`Editar expediente ${
                                            expediente.iue ||
                                            expediente.nro_archivo ||
                                            expediente.ficha
                                        }`}
                                        sx={{ borderRadius: 2 }}
                                    >
                                        Editar
                                    </Button>
                                </TableCell>
                            )}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
