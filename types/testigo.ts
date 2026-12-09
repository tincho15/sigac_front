// Testigos de una solicitud: el placeholder que ocupa el lugar de cada expediente
// en el archivo mientras está desarchivado.
// Reflejan el DTO del backend (Backend/src/dtos/solicitud.dto.js -> toTestigosResponse).

export type UbicacionTestigo = {
    id_ubicacion: number;
    // Texto de la planilla del archivo, p. ej. "SS.7.83". Puede no ser un lugar ("NO VINO")
    localizacion: string | null;
    // Planta Baja, Piso 1, SubSuelo o Deposito Remates, según el prefijo de la localización
    sector: string | null;
    anio: number;
    // materia y observaciones indican qué hay en esa ubicación
    materia: string | null;
    observaciones: string | null;
};

export type Testigo = {
    expediente: {
        id_expediente: number;
        iue: string | null;
        ficha: string | null;
        nro_archivo: string | null;
    };
    juzgado: {
        id_juzgado: number;
        numero: string;
        nombre: string;
    };
    // Año del nro_archivo ("ordinal/año"); null si falta o no tiene esa forma
    anio_archivo: number | null;
    // Todas las del juzgado para anio_archivo; vacío si no se conoce el año o no hay ninguna
    ubicaciones: UbicacionTestigo[];
    solicitud: {
        id_solicitud: number;
        tipo: { id_tipo: number; nombre: string };
        origen: string;
        fecha_inicio: string;
    };
    generado_por: {
        id_usuario: number;
        nombre: string;
    };
    fecha_generacion: string;
};

// Fila de ubicación corregible por el usuario antes de imprimir
export type UbicacionEditable = {
    key: string;
    localizacion: string;
    sector: string;
    materia: string;
    observaciones: string;
};

// Testigo tal como se edita e imprime: todos los datos son texto libre
export type TestigoEditable = {
    key: number;
    iue: string;
    ficha: string;
    nro_archivo: string;
    juzgado: string;
    ubicaciones: UbicacionEditable[];
    nro_solicitud: string;
    tipo: string;
    origen: string;
    fecha_solicitud: string;
    generado_por: string;
    fecha_generacion: string;
    // No viene del backend: lo completa el usuario (o queda en blanco para escribir a mano)
    observaciones: string;
};

export type TestigoCampo = Exclude<keyof TestigoEditable, "key" | "ubicaciones">;
export type UbicacionCampo = Exclude<keyof UbicacionEditable, "key">;
