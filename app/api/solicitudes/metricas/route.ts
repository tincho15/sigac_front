import type { NextRequest } from "next/server";
import { proxyAuthenticated } from "@/lib/auth/session";
import { ROLES } from "@/config/roles";

// Métricas de progreso: cantidad de solicitudes por estado, con rango de fechas
// opcional (?fecha_desde=YYYY-MM-DD&fecha_hasta=YYYY-MM-DD). Solo el administrador.
// Los query params se reenvían tal cual y los valida el backend.
export async function GET(request: NextRequest) {
    return proxyAuthenticated(request, "/solicitudes/metricas", "GET", {
        allowedRoles: [ROLES.ADMINISTRADOR],
    });
}
