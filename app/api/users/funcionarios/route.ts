import { connection } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

// Nombres de los funcionarios activos. A diferencia del listado de usuarios, pueden
// consultarlo los dos roles
export async function GET() {
    // Depende de la sesión: evita que el build intente generarla de antemano
    await connection();

    return proxyToBackend("/users/funcionarios", { method: "GET" });
}
