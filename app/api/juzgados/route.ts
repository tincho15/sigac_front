import { proxyToBackend } from "@/lib/backendProxy";

// Catálogo de juzgados, para elegir uno por su nombre
export async function GET() {
    return proxyToBackend("/juzgados", { method: "GET" });
}
