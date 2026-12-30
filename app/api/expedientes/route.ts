import type { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

// Listado de expedientes: lo ven el administrador y el funcionario.
// Se reenvían la página y los filtros tal cual; los valida el backend.
export async function GET(request: NextRequest) {
    return proxyToBackend(`/expedientes${request.nextUrl.search}`, { method: "GET" });
}
