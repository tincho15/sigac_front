import {
    Box,
    Button,
    CircularProgress,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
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

type BotonExportarProps = {
    idTransferencia: number;
    exportando: boolean;
    disabled: boolean;
    onExportar: (idTransferencia: number) => void;
};

// En pantallas chicas solo se muestra el ícono, para que la tabla no se ensanche
function BotonExportar({ idTransferencia, exportando, disabled, onExportar }: BotonExportarProps) {
    return (
        <Tooltip title="Descargar en CSV">
            {/* El span permite mostrar el tooltip aunque el botón esté deshabilitado */}
            <span>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={disabled}
                    onClick={() => onExportar(idTransferencia)}
                    aria-label={`Exportar transferencia #${idTransferencia} en CSV`}
                    aria-busy={exportando}
                    startIcon={
                        exportando ? (
                            <CircularProgress size={16} color="inherit" />
                        ) : (
                            <FileDownloadOutlinedIcon />
                        )
                    }
                    sx={{
                        borderRadius: 2,
                        whiteSpace: "nowrap",
                        minWidth: { xs: 0, sm: 64 },
                        px: { xs: 1, sm: 1.5 },
                        "& .MuiButton-startIcon": { mr: { xs: 0, sm: 1 }, ml: { xs: 0, sm: -0.5 } },
                    }}
                >
                    <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                        {exportando ? "Exportando..." : "Exportar CSV"}
                    </Box>
                </Button>
            </span>
        </Tooltip>
    );
}

type TransferenciasTableProps = {
    transferencias: TransferenciaListItem[];
    // Exportación en CSV (CU-16). Sin onExportar no se muestra la columna
    onExportar?: (idTransferencia: number) => void;
    // Transferencia que se está exportando: mientras tanto no se puede exportar otra
    exportando?: number | null;
};

// Tabla del listado de transferencias (CU-22), con la exportación de cada una (CU-16)
export default function TransferenciasTable({
    transferencias,
    onExportar,
    exportando = null,
}: TransferenciasTableProps) {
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
                        {onExportar && <TableCell sx={HEADER_CELL_SX} />}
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

                            {onExportar && (
                                <TableCell sx={{ ...BODY_CELL_SX, textAlign: "right" }}>
                                    <BotonExportar
                                        idTransferencia={transferencia.id_transferencia}
                                        exportando={exportando === transferencia.id_transferencia}
                                        disabled={exportando !== null}
                                        onExportar={onExportar}
                                    />
                                </TableCell>
                            )}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
