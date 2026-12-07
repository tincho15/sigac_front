"use client";

import { useState } from "react";
import Link from "next/link";
import {
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import EstadoEditor from "@/components/solicitudes/EstadoEditor";
import type { Solicitud } from "@/services/solicitudes/solicitudService";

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

type SolicitudesTableProps = {
    solicitudes: Solicitud[];
    // Guarda el nuevo estado de una solicitud. Debe resolver al terminar, con éxito o no.
    onUpdateEstado: (idSolicitud: number, idEstado: number) => Promise<void>;
    // Solo el administrador asigna solicitudes; si no se indica, no se muestra la acción
    onAssign?: (solicitud: Solicitud) => void;
};

export default function SolicitudesTable({
    solicitudes,
    onUpdateEstado,
    onAssign,
}: SolicitudesTableProps) {
    // Solo una fila puede estar editando su estado a la vez
    const [editingId, setEditingId] = useState<number | null>(null);

    const handleConfirm = async (idSolicitud: number, idEstado: number) => {
        try {
            await onUpdateEstado(idSolicitud, idEstado);
        } finally {
            setEditingId(null);
        }
    };

    return (
        <TableContainer>
            <Table aria-label="Listado de solicitudes">
                <TableHead>
                    <TableRow>
                        <TableCell sx={HEADER_CELL_SX}>Solicitud</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Fecha</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Estado</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Expedientes</TableCell>
                        <TableCell sx={HEADER_CELL_SX}>Funcionario asignado</TableCell>
                        <TableCell sx={HEADER_CELL_SX} />
                    </TableRow>
                </TableHead>

                <TableBody>
                    {solicitudes.map((solicitud) => (
                        <TableRow
                            key={solicitud.id_solicitud}
                            hover
                            sx={{ "&:last-child td": { borderBottom: 0 } }}
                        >
                            <TableCell sx={BODY_CELL_SX}>
                                <Typography
                                    sx={{
                                        color: "#142D4E",
                                        fontWeight: 700,
                                        fontSize: "0.9rem",
                                    }}
                                >
                                    #{solicitud.id_solicitud}
                                </Typography>

                                <Typography
                                    sx={{ color: "#64748B", fontSize: "0.78rem" }}
                                >
                                    {solicitud.tipo.nombre} · {solicitud.origen}
                                </Typography>
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                {formatFecha(solicitud.fecha_inicio)}
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                <EstadoEditor
                                    estado={solicitud.estado}
                                    editing={editingId === solicitud.id_solicitud}
                                    onStartEdit={() => setEditingId(solicitud.id_solicitud)}
                                    onCancel={() => setEditingId(null)}
                                    onConfirm={(idEstado) =>
                                        handleConfirm(solicitud.id_solicitud, idEstado)
                                    }
                                />
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                {formatExpedientes(solicitud.cantidad_expedientes)}
                            </TableCell>

                            <TableCell sx={BODY_CELL_SX}>
                                {solicitud.asignado ? (
                                    solicitud.asignado.nombre
                                ) : (
                                    <Typography
                                        component="span"
                                        sx={{
                                            color: "#94A3B8",
                                            fontSize: "inherit",
                                            fontStyle: "italic",
                                        }}
                                    >
                                        Sin asignar
                                    </Typography>
                                )}
                            </TableCell>

                            <TableCell sx={{ ...BODY_CELL_SX, whiteSpace: "nowrap" }} align="right">
                                {onAssign && (
                                    <Button
                                        size="small"
                                        onClick={() => onAssign(solicitud)}
                                        sx={{ color: "#24476A", fontWeight: 600 }}
                                    >
                                        {solicitud.asignado ? "Reasignar" : "Asignar"}
                                    </Button>
                                )}

                                <Button
                                    component={Link}
                                    href={`/solicitudes/${solicitud.id_solicitud}`}
                                    size="small"
                                    sx={{ color: "#24476A", fontWeight: 600 }}
                                >
                                    Ver detalle
                                </Button>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}