import UserForm from "@/components/usuarios/UserForm";
import RoleGuard from "@/components/auth/RoleGuard";
import { ROLES } from "@/utils/constants";

export const instant = false;

export default function NuevoUsuarioPage() {
    return (
        <RoleGuard allowedRoles={[ROLES.ADMINISTRADOR]}>
            <UserForm />
        </RoleGuard>
    );
}
