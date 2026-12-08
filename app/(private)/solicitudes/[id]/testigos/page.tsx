import TestigosSolicitud from "@/components/solicitudes/TestigosSolicitud";

export const instant = false;

// Testigos de una solicitud En Proceso: se generan al entrar, se corrigen y se imprimen.
// Pueden acceder los dos roles: el backend restringe a los Funcionarios a las
// solicitudes que tienen asignadas.
export default function TestigosSolicitudPage() {
    return <TestigosSolicitud />;
}
