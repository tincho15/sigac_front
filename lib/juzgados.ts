import { filtrarPorTexto } from "@/lib/busqueda";
import type { JuzgadoResumen } from "@/types/juzgado";

export const describirJuzgado = ({ id_juzgado, numero, nombre }: JuzgadoResumen) =>
    nombre ? `${nombre}${numero ? ` (Nº ${numero})` : ""}` : `Juzgado con ID ${id_juzgado}`;

// El juzgado con ese ID. Si no está en el catálogo (o todavía no se cargó) se
// devuelve sin nombre, para que se vea que hay uno elegido
export const buscarJuzgado = (juzgados: JuzgadoResumen[], idJuzgado: number): JuzgadoResumen =>
    juzgados.find(({ id_juzgado }) => id_juzgado === idJuzgado) ?? {
        id_juzgado: idJuzgado,
        numero: "",
        nombre: "",
    };

export const filtrarJuzgados = (juzgados: JuzgadoResumen[], busqueda: string) =>
    filtrarPorTexto(juzgados, busqueda, ({ nombre }) => nombre);
