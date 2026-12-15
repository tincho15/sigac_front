import { ROLES } from "@/config/roles";
import {
    SessionExpiredError,
    type MetricaEstado,
    type MetricasFiltro,
} from "@/services/solicitudes/solicitudService";

export type Funcionario = {
    id_usuario: number;
    nombre: string;
    email: string;
};

type UserListResponseItem = Funcionario & {
    activo: boolean;
    rol: string;
};

export type FuncionarioConEstado = Funcionario & { activo: boolean };

// Todos los usuarios con rol Funcionario (activos e inactivos), por nombre
export async function getFuncionarios(): Promise<FuncionarioConEstado[]> {
    const response = await fetch("/api/users", { method: "GET", cache: "no-store" });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: UserListResponseItem[] | ApiResponse | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !Array.isArray(data)) {
        const errorData = data && !Array.isArray(data) ? data : null;
        throw new Error(
            errorData?.errors?.join(". ")
            || errorData?.message
            || "No se pudo obtener el listado de funcionarios."
        );
    }

    return data
        .filter((user) => user.rol === ROLES.FUNCIONARIO)
        .map(({ id_usuario, nombre, email, activo }) => ({ id_usuario, nombre, email, activo }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// Funcionarios que pueden recibir una asignación: el backend solo acepta
// usuarios activos con rol Funcionario (asignacion.repository -> findFuncionarioActivo)
export async function getFuncionariosAsignables(): Promise<Funcionario[]> {
    const funcionarios = await getFuncionarios();

    return funcionarios
        .filter((funcionario) => funcionario.activo)
        .map(({ id_usuario, nombre, email }) => ({ id_usuario, nombre, email }));
}

// Nombres de los funcionarios activos, sin repetir. Pueden consultarlo los dos roles
export async function getNombresFuncionarios(): Promise<string[]> {
    const response = await fetch("/api/users/funcionarios", { cache: "no-store" });

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: { nombre: string }[] | null = await response.json().catch(() => null);

    if (!response.ok || !Array.isArray(data)) {
        throw new Error("No se pudo obtener el listado de funcionarios.");
    }

    return [...new Set(data.map(({ nombre }) => nombre))];
}

// Respuesta de GET /users/:id/metricas: solicitudes asignadas actualmente al
// usuario, por estado (incluye los estados sin solicitudes)
export type MetricasUsuario = {
    status: "success";
    id_usuario: number;
    fecha_desde: string | null;
    fecha_hasta: string | null;
    total: number;
    solicitudes: MetricaEstado[];
};

export async function getMetricasUsuario(
    idUsuario: number,
    { fecha_desde, fecha_hasta }: MetricasFiltro = {}
): Promise<MetricasUsuario> {
    const params = new URLSearchParams();
    if (fecha_desde) params.set("fecha_desde", fecha_desde);
    if (fecha_hasta) params.set("fecha_hasta", fecha_hasta);
    const query = params.toString();

    const response = await fetch(
        `/api/users/${idUsuario}/metricas${query ? `?${query}` : ""}`,
        { method: "GET", cache: "no-store" }
    );

    if (response.status === 401) {
        throw new SessionExpiredError();
    }

    const data: MetricasUsuario | ApiResponse | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || !data || !("solicitudes" in data) || !Array.isArray(data.solicitudes)) {
        // Una respuesta sin la forma esperada no trae mensaje de error
        const failure = data && !("solicitudes" in data) ? data : null;
        throw new Error(
            failure?.errors?.join(". ")
            || failure?.message
            || "No se pudieron obtener las métricas del funcionario."
        );
    }

    return data;
}

export type ChangePasswordData = {
    currentPassword?: string;
    newPassword: string;
};

type ApiResponse = {
    status: "success" | "error";
    message?: string;
    errors?: string[];
};

export async function changePassword(
    passwordData: ChangePasswordData
): Promise<void> {
    const response = await fetch("/api/users/change-password", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(passwordData),
    });

    const data: ApiResponse | null = await response
        .json()
        .catch(() => null);

    if (!response.ok || data?.status !== "success") {
        const errorMessage = data?.errors?.join(". ")
            || data?.message
            || "No se pudo cambiar la contraseña.";

        throw new Error(errorMessage);
    }
}
