"use client";

import { useEffect, useRef, useState } from "react";
import { Autocomplete, TextField } from "@mui/material";
import { useAuth } from "@/components/auth/AuthContext";
import { TRANSFERENCIA_LIMITS } from "@/config/transferencias";
import { filtrarPorTexto } from "@/lib/busqueda";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { getNombresFuncionarios } from "@/services/users/userService";

type BuscadorReceptorProps = {
    value: string;
    onChange: (value: string) => void;
    disabled: boolean;
    error?: string;
};

// Nombre de quien recibió los expedientes. Sugiere los funcionarios activos, pero admite
// cualquier otro: el archivo puede nombrar a alguien que no es usuario del sistema
export default function BuscadorReceptor({
    value,
    onChange,
    disabled,
    error,
}: BuscadorReceptorProps) {
    const { logout } = useAuth();
    const [nombres, setNombres] = useState<string[]>([]);
    const [sinSugerencias, setSinSugerencias] = useState(false);

    // Evita repetir la consulta cuando cambia la referencia de logout
    const logoutRef = useRef(logout);

    useEffect(() => {
        logoutRef.current = logout;
    }, [logout]);

    useEffect(() => {
        let active = true;

        getNombresFuncionarios()
            .then((resultado) => {
                if (!active) return;
                setNombres(resultado);
                setSinSugerencias(false);
            })
            .catch((err) => {
                if (!active) return;
                if (err instanceof SessionExpiredError) {
                    void logoutRef.current();
                    return;
                }
                setSinSugerencias(true);
            });

        return () => {
            active = false;
        };
    }, []);

    return (
        <Autocomplete
            // Se vuelve a montar al habilitarlo, igual que BuscadorJuzgado
            key={disabled ? "deshabilitado" : "habilitado"}
            freeSolo
            forcePopupIcon={nombres.length > 0}
            options={nombres}
            // Lo escrito es el valor, se elija o no una sugerencia
            value={value}
            inputValue={value}
            onInputChange={(_, nuevo) => onChange(nuevo)}
            filterOptions={(opciones, { inputValue }) =>
                filtrarPorTexto(opciones, inputValue, (nombre) => nombre)
            }
            disabled={disabled}
            fullWidth
            size="small"
            renderInput={(params) => (
                <TextField
                    {...params}
                    error={!!error}
                    helperText={
                        error ??
                        (sinSugerencias
                            ? "No se pudo obtener el listado de funcionarios: escriba el nombre completo"
                            : undefined)
                    }
                    placeholder="Escriba el nombre de quien recibió"
                    slotProps={{
                        ...params.slotProps,
                        htmlInput: {
                            ...params.slotProps.htmlInput,
                            maxLength: TRANSFERENCIA_LIMITS.USUARIO_RECEPTOR_MAX_LENGTH,
                            "aria-label": "Funcionario que recibe",
                        },
                    }}
                />
            )}
        />
    );
}
