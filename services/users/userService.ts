import { ROLES } from "@/config/roles";

export type Funcionario = {
    id_usuario: number;
    nombre: string;
    email: string;
};

type UserListResponseItem = Funcionario & {
    activo: boolean;
    rol: string;
};

// Funcionarios que pueden recibir una asignación: el backend solo acepta
// usuarios activos con rol Funcionario (asignacion.repository -> findFuncionarioActivo)
export async function getFuncionariosAsignables(): Promise<Funcionario[]> {
    const response = await fetch("/api/users", { method: "GET", cache: "no-store" });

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
        .filter((user) => user.activo && user.rol === ROLES.FUNCIONARIO)
        .map(({ id_usuario, nombre, email }) => ({ id_usuario, nombre, email }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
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
