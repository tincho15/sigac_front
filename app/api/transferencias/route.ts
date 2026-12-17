import { NextResponse, type NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

// Listado de transferencias (CU-22): lo ven el administrador y el funcionario.
// Se reenvían la página y los filtros tal cual; los valida el backend.
export async function GET(request: NextRequest) {
    return proxyToBackend(`/transferencias${request.nextUrl.search}`, { method: "GET" });
}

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
