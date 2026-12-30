import { NextResponse } from "next/server";
import { proxyArchivoDelBackend } from "@/lib/backendProxy";

// Mismo criterio que el validador del backend: entero positivo sin ceros a la izquierda
const ID_PATTERN = /^[1-9]\d{0,9}$/;

// Descargar el CSV de una transferencia (CU-16). Lo pueden hacer el administrador y el
// funcionario; el backend verifica el rol
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    // Se valida antes de reenviar para no armar rutas arbitrarias hacia el backend
    if (!ID_PATTERN.test(id)) {
        return NextResponse.json(
            { status: "error", errors: ["id debe ser un entero positivo"] },
            { status: 400 }
        );
    }

    return proxyArchivoDelBackend(`/transferencias/${id}/exportacion`);
}
