// Rango de fechas (YYYY-MM-DD). Acepta el filtro aplicado o la respuesta del
// backend, que informa con null los extremos abiertos.
type Rango = {
    fecha_desde?: string | null;
    fecha_hasta?: string | null;
};

// YYYY-MM-DD -> DD/MM/YYYY (sin pasar por Date para no correr el día por zona horaria)
export function formatFecha(fecha: string) {
    const [anio, mes, dia] = fecha.split("-");
    return `${dia}/${mes}/${anio}`;
}

// Texto que describe el rango de fechas de creación aplicado a las métricas
export function describirRango({ fecha_desde, fecha_hasta }: Rango) {
    if (fecha_desde && fecha_hasta) {
        return `Solicitudes creadas entre el ${formatFecha(fecha_desde)} y el ${formatFecha(fecha_hasta)}`;
    }
    if (fecha_desde) return `Solicitudes creadas desde el ${formatFecha(fecha_desde)}`;
    if (fecha_hasta) return `Solicitudes creadas hasta el ${formatFecha(fecha_hasta)}`;
    return "Todas las solicitudes registradas";
}

export function hayRango(filtro: Rango) {
    return Boolean(filtro.fecha_desde || filtro.fecha_hasta);
}
