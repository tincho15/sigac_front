// Sin tildes ni mayúsculas
const normalizarTexto = (texto: string) =>
    texto
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase();

// Opciones cuyo texto contiene todas las palabras buscadas, completas o no y en
// cualquier orden: "apel civil" encuentra "Trib.Apel. Civil 1 T"
export function filtrarPorTexto<T>(opciones: T[], busqueda: string, getTexto: (opcion: T) => string) {
    const palabras = normalizarTexto(busqueda).split(/\s+/).filter(Boolean);
    if (palabras.length === 0) return opciones;

    return opciones.filter((opcion) => {
        const comparable = normalizarTexto(getTexto(opcion));
        return palabras.every((palabra) => comparable.includes(palabra));
    });
}
