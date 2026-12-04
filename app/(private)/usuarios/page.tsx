import UserList from "@/components/usuarios/UserList";
import RoleGuard from "@/components/auth/RoleGuard";
import { ROLES } from "@/utils/constants";

export const instant = false;

export default function UsuariosPage() {
    return (
        <RoleGuard allowedRoles={[ROLES.ADMINISTRADOR]}>
            <UserList />
        </RoleGuard>
    );
}
