import NuevaTransferenciaForm from "@/components/transferencias/NuevaTransferenciaForm";

export const instant = false;

// Carga de un relacionado de transferencia (CU-15). Pueden acceder los dos roles.
export default function NuevaTransferenciaPage() {
    return <NuevaTransferenciaForm />;
}
