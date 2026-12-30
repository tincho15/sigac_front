import {
    emptyExpediente,
    toNuevoExpediente,
    type ExpedienteFormData,
} from "@/lib/solicitudes/solicitudForm";
import type { CambiosExpediente, ExpedienteListItem } from "@/types/expediente";

export function toExpedienteForm(expediente: ExpedienteListItem): ExpedienteFormData {
    return {
        ...emptyExpediente(),
        id_expediente: expediente.id_expediente,
        iue: expediente.iue ?? "",
        ficha: expediente.ficha ?? "",
        nro_archivo: expediente.nro_archivo ?? "",
        id_juzgado: String(expediente.juzgado.id_juzgado),
    };
}

// Compara el formulario con el expediente y devuelve solo lo que cambió (vacío si no
// cambió nada). Un identificador que se vació se envía como null, que lo borra.
export function buildCambiosExpediente(
    original: ExpedienteListItem,
    formData: ExpedienteFormData
): CambiosExpediente {
    const cambios: CambiosExpediente = {};
    const actual = toNuevoExpediente(formData);

    for (const campo of ["iue", "ficha", "nro_archivo"] as const) {
        const valor = actual[campo] ?? null;
        if (valor !== (original[campo] || null)) {
            cambios[campo] = valor;
        }
    }

    // Sin juzgado elegido no hay valor que enviar: lo marca la validación
    if (formData.id_juzgado && actual.id_juzgado !== original.juzgado.id_juzgado) {
        cambios.id_juzgado = actual.id_juzgado;
    }

    return cambios;
}
