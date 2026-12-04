import EditarSolicitudForm from "@/components/solicitudes/EditarSolicitudForm";

export const instant = false;

// Edición de una solicitud (CU-11). Pueden acceder los dos roles: el backend
// restringe a los Funcionarios a las solicitudes que tienen asignadas.
export default function EditarSolicitudPage() {
    return <EditarSolicitudForm />;
}
