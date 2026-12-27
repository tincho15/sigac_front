import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME } from "@/config/authCookie";
import { EXTRACCION_LIMITS } from "@/config/solicitudes";
import { proxyToBackend } from "@/lib/backendProxy";

const MB = 1024 * 1024;
// Las fotos permitidas más un margen para los separadores del formulario multipart
const MAX_BYTES = (EXTRACCION_LIMITS.MAX_FOTOS * EXTRACCION_LIMITS.ARCHIVO_MAX_MB + 1) * MB;

const errorResponse = (message: string, status: number) =>
    NextResponse.json({ status: "error", message }, { status });

// Leer el documento de una solicitud (fotos, PDF u ODT) y devolver un borrador para
// revisar (CU-07). No guarda nada. El backend verifica el rol, el formato y el tamaño.
export async function POST(request: NextRequest) {
    // Antes de leer los archivos: no se reciben los de quien no tiene sesión
    if (!request.cookies.has(AUTH_COOKIE_NAME)) {
        return errorResponse("No hay una sesión activa.", 401);
    }

    if (Number(request.headers.get("content-length")) > MAX_BYTES) {
        return errorResponse(
            `Cada archivo puede tener hasta ${EXTRACCION_LIMITS.ARCHIVO_MAX_MB} MB`,
            413
        );
    }

    const recibido = await request.formData().catch(() => null);
    const archivos = (recibido?.getAll("archivos") ?? []).filter(
        (archivo): archivo is File => archivo instanceof File
    );

    if (archivos.length === 0) {
        return errorResponse("Debe seleccionar un PDF, un ODT o las fotos del formulario", 400);
    }

    // Se reenvían solo los archivos
    const formData = new FormData();
    for (const archivo of archivos) {
        formData.append("archivos", archivo, archivo.name);
    }

    return proxyToBackend("/solicitudes/extraccion", { method: "POST", body: formData });
}
