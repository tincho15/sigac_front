import Metricas from "@/components/metricas/Metricas";
import RoleGuard from "@/components/auth/RoleGuard";
import { ROLES } from "@/utils/constants";

export const instant = false;

export default function MetricasPage() {
    return (
        <RoleGuard allowedRoles={[ROLES.ADMINISTRADOR]}>
            <Metricas />
        </RoleGuard>
    );
}
