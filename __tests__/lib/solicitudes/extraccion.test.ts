import { describe, expect, it } from "vitest";
import {
    aplicarJuzgado,
    desdeExtraccion,
    describirMensaje,
    formularioVacio,
    juzgadosPorElegir,
    sinDudoso,
    validarArchivos,
} from "@/lib/solicitudes/extraccion";
import { EMPTY_FORM, emptyExpediente } from "@/lib/solicitudes/solicitudForm";
import { makeExtraccionSolicitud } from "../../helpers/fixtures";

const archivo = (nombre: string, tipo = "", bytes = 10) => {
    const file = new File(["x"], nombre, { type: tipo });
    Object.defineProperty(file, "size", { value: bytes });
    return file;
};

describe("describirMensaje", () => {
    it.each([
        ["expedientes[1].iue: lectura dudosa", "Expediente 2 · IUE: lectura dudosa"],
        ["expedientes[0]: ya está registrado en otro juzgado", "Expediente 1: ya está registrado en otro juzgado"],
        ["expedientes[2].otro: x", "Expediente 3 · otro: x"],
        ["origen: el archivo no indica quién hace la solicitud", "Origen: el archivo no indica quién hace la solicitud"],
        ["id_tipo: no se reconoció el tipo", "Tipo: no se reconoció el tipo"],
        ["desconocido: x", "Desconocido: x"],
        ["hoja 2 sin listado", "Hoja 2 sin listado"],
    ])("%s", (mensaje, esperado) => {
        expect(describirMensaje(mensaje)).toBe(esperado);
    });
});

describe("desdeExtraccion", () => {
    it("completa el formulario y conserva el id de los expedientes registrados", () => {
        const extraccion = makeExtraccionSolicitud();
        const resultado = desdeExtraccion(extraccion);

        expect(resultado.formData).toEqual({ id_tipo: 2, origen: "Juzgado Civil", observaciones: "Urgente" });
        expect(resultado.expedientes[0]).toMatchObject({
            id_registrado: 8,
            iue: "2-55/2019",
            ficha: "F-8",
            nro_archivo: "",
            id_juzgado: "4",
            observaciones: "Caja 3",
        });
        expect(resultado.expedientes[1]).not.toHaveProperty("id_registrado");
        expect(resultado.expedientes[1]).toMatchObject({ iue: "2-1/2020", observaciones: "" });
        expect(resultado.documento).toBe(extraccion.documento);
        expect(resultado.errores).toEqual([]);
        expect(resultado.advertencias).toEqual([
            "Expediente 2 · IUE: lectura dudosa (confianza 60%), verifíquela",
            "1 de 2 expedientes no figuran como registrados; se registrarán al confirmar",
        ]);
    });

    it("deja vacío lo que no se leyó", () => {
        const resultado = desdeExtraccion(
            makeExtraccionSolicitud({
                borrador: { expedientes: [] },
                expedientes: [
                    {
                        ...makeExtraccionSolicitud().expedientes[1],
                        iue: null,
                        ficha: "F-1",
                        id_juzgado: null,
                        observaciones: "leída",
                    },
                    { ...makeExtraccionSolicitud().expedientes[1], observaciones: null },
                ],
                errores: ["origen: el archivo no indica quién hace la solicitud; complételo"],
            })
        );

        expect(resultado.formData).toEqual(EMPTY_FORM);
        expect(resultado.expedientes[0]).toMatchObject({ iue: "", ficha: "F-1", id_juzgado: "", observaciones: "leída" });
        expect(resultado.expedientes[1].observaciones).toBe("");
        expect(resultado.errores).toEqual(["Origen: el archivo no indica quién hace la solicitud; complételo"]);
    });

    it("sin expedientes leídos deja una fila vacía", () => {
        const resultado = desdeExtraccion(
            makeExtraccionSolicitud({ borrador: { expedientes: [] }, expedientes: [] })
        );
        expect(resultado.expedientes).toHaveLength(1);
        expect(formularioVacio(EMPTY_FORM, resultado.expedientes)).toBe(true);
    });
});

describe("formularioVacio", () => {
    it("detecta cualquier dato ingresado", () => {
        expect(formularioVacio(EMPTY_FORM, [])).toBe(true);
        expect(formularioVacio({ ...EMPTY_FORM, origen: "  " }, [emptyExpediente()])).toBe(true);

        expect(formularioVacio({ ...EMPTY_FORM, id_tipo: 1 }, [])).toBe(false);
        expect(formularioVacio({ ...EMPTY_FORM, origen: "x" }, [])).toBe(false);
        expect(formularioVacio({ ...EMPTY_FORM, observaciones: "x" }, [])).toBe(false);
        for (const campo of ["iue", "ficha", "nro_archivo", "observaciones", "id_juzgado"] as const) {
            expect(formularioVacio(EMPTY_FORM, [emptyExpediente(), { ...emptyExpediente(), [campo]: "4" }])).toBe(false);
        }
    });
});

describe("validarArchivos", () => {
    it("acepta un documento o varias fotos", () => {
        expect(validarArchivos([archivo("oficio.odt")])).toBeNull();
        expect(validarArchivos([archivo("a.jpg", "image/jpeg"), archivo("b.PNG")])).toBeNull();
    });

    it("rechaza varios archivos que no son todos fotos", () => {
        expect(validarArchivos([archivo("a.jpg", "image/jpeg"), archivo("b.pdf", "application/pdf")])).toBe(
            "Solo se pueden cargar varios archivos si todos son fotos"
        );
    });

    it("rechaza más de 10 fotos", () => {
        const fotos = Array.from({ length: 11 }, (_, i) => archivo(`${i}.jpg`, "image/jpeg"));
        expect(validarArchivos(fotos)).toBe("Puede cargar hasta 10 fotos, una por hoja del formulario");
    });

    it("rechaza archivos de más de 10 MB", () => {
        expect(validarArchivos([archivo("grande.pdf", "application/pdf", 10 * 1024 * 1024 + 1)])).toBe(
            "Cada archivo puede tener hasta 10 MB"
        );
    });
});

describe("revisión de lo leído", () => {
    const sinIdentificar = () =>
        makeExtraccionSolicitud({
            borrador: { id_tipo: 2, origen: "Florida", expedientes: [{ iue: "2-1/2020" }, { ficha: "F-1" }] },
            juzgados: [
                {
                    texto: "Jdo Florida 2do",
                    id_juzgado: null,
                    cantidad_expedientes: 2,
                    sugeridos: [{ id_juzgado: 4, numero: "1", nombre: "Juzgado Civil" }],
                },
            ],
            expedientes: [
                {
                    id_expediente: null,
                    iue: "2-1/2020",
                    ficha: null,
                    nro_archivo: "5/2020",
                    juzgado: "Jdo Florida 2do",
                    id_juzgado: null,
                    observaciones: null,
                    confianza: { iue: 0.95, nro_archivo: 0.55, ficha: null },
                },
                {
                    id_expediente: null,
                    iue: null,
                    ficha: "F-1",
                    nro_archivo: null,
                    juzgado: "Jdo Florida 2do",
                    id_juzgado: null,
                    observaciones: null,
                    confianza: { iue: 0.2, ficha: 0.7 },
                },
            ],
            errores: [
                'id_juzgado: no se pudo identificar el juzgado "Jdo Florida 2do"; selecciónelo',
                "origen: algo",
            ],
        });

    it("guarda el juzgado leído y los datos dudosos de cada expediente", () => {
        const resultado = desdeExtraccion(makeExtraccionSolicitud());
        expect(resultado.expedientes[0].lectura).toEqual({ juzgado: "Juzgado Civil", dudosos: {} });
        expect(resultado.expedientes[1].lectura).toEqual({ juzgado: "Juzgado Civil", dudosos: { iue: 0.6 } });
        expect(resultado.juzgadosSinIdentificar).toEqual([]);
    });

    it("no marca como dudoso un dato vacío ni uno sin confianza", () => {
        const [primero, segundo] = desdeExtraccion(sinIdentificar()).expedientes;
        expect(primero.lectura?.dudosos).toEqual({ nro_archivo: 0.55 });
        expect(segundo.lectura?.dudosos).toEqual({ ficha: 0.7 });
    });

    it("informa los juzgados sin identificar y saca su error de la lista", () => {
        const resultado = desdeExtraccion(sinIdentificar());
        expect(resultado.juzgadosSinIdentificar).toEqual([
            { texto: "Jdo Florida 2do", sugeridos: [{ id_juzgado: 4, numero: "1", nombre: "Juzgado Civil" }] },
        ]);
        expect(resultado.errores).toEqual(["Origen: algo"]);
    });

    it("juzgadosPorElegir cuenta los expedientes que todavía no tienen juzgado", () => {
        const { juzgadosSinIdentificar, expedientes } = desdeExtraccion(sinIdentificar());
        expect(juzgadosPorElegir(juzgadosSinIdentificar, expedientes)).toEqual([
            { ...juzgadosSinIdentificar[0], cantidad: 2 },
        ]);

        const uno = [{ ...expedientes[0], id_juzgado: "6" }, expedientes[1]];
        expect(juzgadosPorElegir(juzgadosSinIdentificar, uno)[0].cantidad).toBe(1);

        const ninguno = expedientes.map((e) => ({ ...e, id_juzgado: "6" }));
        expect(juzgadosPorElegir(juzgadosSinIdentificar, ninguno)).toEqual([]);
    });

    it("aplicarJuzgado completa solo los de ese juzgado que no tienen uno", () => {
        const { expedientes } = desdeExtraccion(sinIdentificar());
        const otro = { ...emptyExpediente(), lectura: { juzgado: "Otro", dudosos: {} } };
        const manual = emptyExpediente();
        const elegido = { ...expedientes[1], id_juzgado: "6" };

        const resultado = aplicarJuzgado([expedientes[0], elegido, otro, manual], "Jdo Florida 2do", 4);

        expect(resultado.map((e) => e.id_juzgado)).toEqual(["4", "6", "", ""]);
        expect(resultado[1]).toBe(elegido);
        expect(resultado[2]).toBe(otro);
    });

    it("sinDudoso quita la marca de un dato y deja el resto", () => {
        const [primero] = desdeExtraccion(sinIdentificar()).expedientes;
        const conDos = { ...primero, lectura: { juzgado: null, dudosos: { iue: 0.5, ficha: 0.6 } } };

        expect(sinDudoso(conDos, "iue").lectura?.dudosos).toEqual({ ficha: 0.6 });
        expect(sinDudoso(conDos, "nro_archivo")).toBe(conDos);
        const manual = emptyExpediente();
        expect(sinDudoso(manual, "iue")).toBe(manual);
    });
});
