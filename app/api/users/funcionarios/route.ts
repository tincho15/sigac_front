import { proxyToBackend } from "@/lib/backendProxy";

// Nombres de los funcionarios activos. A diferencia del listado de usuarios, pueden
// consultarlo los dos roles
export async function GET() {
    return proxyToBackend("/users/funcionarios", { method: "GET" });
}
