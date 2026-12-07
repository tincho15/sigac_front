import { NextResponse, type NextRequest } from "next/server";
import { proxyAuthenticated } from "@/lib/auth/session";
import { ROLES } from "@/config/roles";

// Mismo criterio que el validador del backend: entero positivo sin ceros a la izquierda
const ID_PATTERN = /^[1-9]\d{0,9}$/;

// Asignar o reasignar una solicitud a un funcionario: solo el administrador.
// Body: { id_asignado }. El backend responde 201 si crea la asignación y 200
// si la solicitud ya estaba asignada a ese funcionario.
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    if (!ID_PATTERN.test(id)) {
        return NextResponse.json(
            { status: "error", errors: ["id debe ser un entero positivo"] },
            { status: 400 }
        );
    }

    return proxyAuthenticated(request, `/solicitudes/${id}/asignaciones`, "POST", {
        allowedRoles: [ROLES.ADMINISTRADOR],
    });
}
