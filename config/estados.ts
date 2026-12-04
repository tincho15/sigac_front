// Estados de una solicitud, tal como los precarga el backend (tabla estado, ver prisma/seed.js).
// Los ids siguen el orden del seed: si se cambia el catálogo, hay que actualizarlos acá.
export const ESTADOS_SOLICITUD = [
    { id_estado: 1, nombre: "Pendiente" },
    { id_estado: 2, nombre: "En Proceso" },
    { id_estado: 3, nombre: "Finalizada" },
    { id_estado: 4, nombre: "Cancelada" },
] as const;
