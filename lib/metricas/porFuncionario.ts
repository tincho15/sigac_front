import type { MetricaEstado } from "@/services/solicitudes/solicitudService";
import type { FuncionarioConEstado, MetricasUsuario } from "@/services/users/userService";

export type FilaFuncionario = {
    id_usuario: number;
    nombre: string;
    activo: boolean;
    total: number;
    estados: MetricaEstado[];
};

// Arma las filas de la vista por funcionario. Se muestran todos los activos y,
// de los inactivos, solo los que tienen solicitudes en el período: así no se
// pierden solicitudes asignadas a alguien que ya no está (y los totales coinciden
// con la vista general). Orden: más solicitudes primero, luego por nombre.
export function armarFilas(
    funcionarios: FuncionarioConEstado[],
    metricas: MetricasUsuario[]
): FilaFuncionario[] {
    const porUsuario = new Map(metricas.map((m) => [m.id_usuario, m]));

    return funcionarios
        .map((funcionario) => {
            const m = porUsuario.get(funcionario.id_usuario);
            return {
                id_usuario: funcionario.id_usuario,
                nombre: funcionario.nombre,
                activo: funcionario.activo,
                total: m?.total ?? 0,
                estados: m?.solicitudes ?? [],
            };
        })
        .filter((fila) => fila.activo || fila.total > 0)
        .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es"));
}
