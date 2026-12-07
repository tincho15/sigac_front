"use client";

import { useState } from "react";
import {
    CircularProgress,
    IconButton,
    MenuItem,
    Select,
    Box,
} from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import EstadoChip from "@/components/solicitudes/EstadoChip";
import { ESTADOS_SOLICITUD } from "@/config/estados";

type EstadoEditorProps = {
    estado: { id_estado: number; nombre: string };
    editing: boolean;
    onStartEdit: () => void;
    onCancel: () => void;
    // Guarda el nuevo estado. Debe resolver al terminar (con éxito o no) para cerrar la edición.
    onConfirm: (idEstado: number) => Promise<void>;
};

// Muestra el estado como chip con un lápiz; al editar, lo reemplaza por un
// desplegable con los estados y los botones para confirmar o cancelar el cambio.
export default function EstadoEditor({
    estado,
    editing,
    onStartEdit,
    onCancel,
    onConfirm,
}: EstadoEditorProps) {
    const [selected, setSelected] = useState(estado.id_estado);
    const [saving, setSaving] = useState(false);

    const handleStartEdit = () => {
        setSelected(estado.id_estado);
        onStartEdit();
    };

    const handleConfirm = async () => {
        setSaving(true);

        try {
            await onConfirm(selected);
        } finally {
            setSaving(false);
        }
    };

    if (!editing) {
        return (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <EstadoChip nombre={estado.nombre} />

                <IconButton
                    size="small"
                    aria-label="Editar estado"
                    onClick={handleStartEdit}
                    sx={{ color: "#64748B" }}
                >
                    <EditRoundedIcon fontSize="small" />
                </IconButton>
            </Box>
        );
    }

    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Select
                size="small"
                value={selected}
                disabled={saving}
                onChange={(event) => setSelected(Number(event.target.value))}
                inputProps={{ "aria-label": "Nuevo estado" }}
                sx={{ minWidth: 140, fontSize: "0.875rem" }}
            >
                {ESTADOS_SOLICITUD.map((opcion) => (
                    <MenuItem key={opcion.id_estado} value={opcion.id_estado}>
                        {opcion.nombre}
                    </MenuItem>
                ))}
            </Select>

            {saving ? (
                <CircularProgress size={20} sx={{ mx: 1 }} aria-label="Guardando" />
            ) : (
                <>
                    <IconButton
                        size="small"
                        aria-label="Confirmar cambio de estado"
                        disabled={selected === estado.id_estado}
                        onClick={handleConfirm}
                        sx={{ color: "#245B3D" }}
                    >
                        <CheckRoundedIcon fontSize="small" />
                    </IconButton>

                    <IconButton
                        size="small"
                        aria-label="Cancelar cambio de estado"
                        onClick={onCancel}
                        sx={{ color: "#64748B" }}
                    >
                        <CloseRoundedIcon fontSize="small" />
                    </IconButton>
                </>
            )}
        </Box>
    );
}
