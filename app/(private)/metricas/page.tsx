import MetricasSolicitudes from "@/components/metricas/MetricasSolicitudes";
import RoleGuard from "@/components/auth/RoleGuard";
import { ROLES } from "@/utils/constants";

export const instant = false;

export default function MetricasPage() {
    return (
        <RoleGuard allowedRoles={[ROLES.ADMINISTRADOR]}>
            <MetricasSolicitudes />
        </RoleGuard>
    );
}
