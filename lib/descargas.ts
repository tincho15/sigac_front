// Descarga en el navegador de archivos que devuelve el backend (p. ej. un CSV)

export type ArchivoDescargado = {
    nombre: string;
    contenido: Blob;
};

// Nombre del archivo según el encabezado Content-Disposition
// (attachment; filename="transferencia-4.csv"), o null si no lo indica
export function nombreDeArchivo(contentDisposition: string | null): string | null {
    const coincidencia = /filename="?([^";]+)"?/i.exec(contentDisposition ?? "");
    return coincidencia ? coincidencia[1].trim() : null;
}

// Guarda el archivo con el nombre indicado, como cualquier descarga del navegador
export function descargarArchivo({ nombre, contenido }: ArchivoDescargado) {
    const url = URL.createObjectURL(contenido);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
}
