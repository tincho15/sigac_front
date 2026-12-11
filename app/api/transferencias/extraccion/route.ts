import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME } from "@/config/authCookie";
import { TRANSFERENCIA_LIMITS } from "@/config/transferencias";
import { proxyToBackend } from "@/lib/backendProxy";

// Margen para los demás campos y los separadores del formulario multipart
const MAX_BYTES = (TRANSFERENCIA_LIMITS.ARCHIVO_MAX_MB + 1) * 1024 * 1024;

const errorResponse = (message: string, status: number) =>
    NextResponse.json({ status: "error", message }, { status });

// Leer un relacionado de transferencia (PDF u ODS) y devolver un borrador para
// revisar. No guarda nada. El backend verifica el formato y el tamaño del archivo.
export async function POST(request: NextRequest) {
    // Antes de leer el archivo: no se recibe el de quien no tiene sesión
    if (!request.cookies.has(AUTH_COOKIE_NAME)) {
        return errorResponse("No hay una sesión activa.", 401);
    }

    if (Number(request.headers.get("content-length")) > MAX_BYTES) {
        return errorResponse(
            `El archivo supera el tamaño máximo de ${TRANSFERENCIA_LIMITS.ARCHIVO_MAX_MB} MB`,
            413
        );
    }

    const recibido = await request.formData().catch(() => null);
    const archivo = recibido?.get("archivo");

    if (!(archivo instanceof File)) {
        return errorResponse("Debe seleccionar un archivo PDF u ODS", 400);
    }

    // Se reenvían solo los campos esperados
    const formData = new FormData();
    const idJuzgado = recibido?.get("id_juzgado");
    if (typeof idJuzgado === "string") {
        formData.append("id_juzgado", idJuzgado);
    }
    formData.append("archivo", archivo, archivo.name);

    return proxyToBackend("/transferencias/extraccion", { method: "POST", body: formData });
}
