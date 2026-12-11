import { NextResponse, type NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

// Registrar una transferencia ya revisada, con sus expedientes (CU-15).
// Pueden hacerlo el administrador y el funcionario.
export async function POST(request: NextRequest) {
    const body = await request.json().catch(() => null);

    if (body === null) {
        return NextResponse.json(
            { status: "error", message: "El cuerpo de la solicitud no es válido." },
            { status: 400 }
        );
    }

    return proxyToBackend("/transferencias", { method: "POST", body });
}
