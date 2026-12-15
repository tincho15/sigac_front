import { connection } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

// Catálogo de juzgados, para elegir uno por su nombre
export async function GET() {
    // Depende de la sesión: evita que el build intente generarla de antemano
    await connection();

    return proxyToBackend("/juzgados", { method: "GET" });
}
