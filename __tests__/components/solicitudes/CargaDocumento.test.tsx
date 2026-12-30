import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NuevaSolicitudForm from "@/components/solicitudes/NuevaSolicitudForm";
import type { ExtraccionSolicitud } from "@/types/solicitud";
import { resetAuth } from "../../helpers/auth";
import { makeExtraccionSolicitud } from "../../helpers/fixtures";
import { getSelects } from "../../helpers/juzgados";
import { resetNavigation, router } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));
vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

const service = vi.hoisted(() => ({ createSolicitud: vi.fn(), extraerSolicitud: vi.fn() }));
vi.mock("@/services/solicitudes/solicitudService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...service,
}));

const fotos = [
    new File(["x"], "hoja1.jpg", { type: "image/jpeg" }),
    new File(["x"], "hoja2.jpg", { type: "image/jpeg" }),
];
const odt = new File(["x"], "oficio.odt", { type: "application/vnd.oasis.opendocument.text" });

const origen = () => screen.getByPlaceholderText(/Quién realiza la solicitud/);
const inputFotos = () => screen.getByLabelText("Fotos de la solicitud");
const inputDocumento = () => screen.getByLabelText("Documento de la solicitud");

beforeEach(() => {
    resetAuth();
    resetNavigation();
    service.createSolicitud.mockReset();
    service.extraerSolicitud.mockReset();
});

describe("carga desde un documento", () => {
    it("completa el formulario con las fotos y guarda el documento", async () => {
        const extraccion = makeExtraccionSolicitud();
        service.extraerSolicitud.mockResolvedValueOnce(extraccion);
        service.createSolicitud.mockResolvedValueOnce({ id_solicitud: 5 });
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);

        await user.upload(inputFotos(), fotos);

        expect(service.extraerSolicitud).toHaveBeenCalledWith(fotos, expect.any(AbortSignal));
        const avisos = await screen.findByRole("alert");
        expect(avisos).toHaveTextContent("Se completó el formulario con los datos del documento");
        expect(avisos).toHaveTextContent("Expediente 2 · IUE: lectura dudosa (confianza 60%), verifíquela");
        expect(origen()).toHaveValue("Juzgado Civil");
        expect(getSelects()[0]).toHaveTextContent("Desarchivo");
        expect(screen.getByText("Expedientes (2)")).toBeInTheDocument();

        await user.click(within(avisos).getByRole("button", { name: /close/i }));
        expect(screen.queryByText("Se completó el formulario con los datos del documento")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Guardar" }));
        await waitFor(() => expect(router.push).toHaveBeenCalledWith("/solicitudes"));
        expect(service.createSolicitud).toHaveBeenCalledWith({
            id_tipo: 2,
            origen: "Juzgado Civil",
            observaciones: "Urgente",
            expedientes: [
                { id_expediente: 8, observaciones: "Caja 3" },
                { iue: "2-1/2020", ficha: undefined, nro_archivo: undefined, id_juzgado: 4, observaciones: undefined },
            ],
            documento: extraccion.documento,
        });
    });

    it("muestra lo que falta completar", async () => {
        service.extraerSolicitud.mockResolvedValueOnce(
            makeExtraccionSolicitud({
                errores: ["id_tipo: no se reconoció el tipo de solicitud; selecciónelo"],
                advertencias: [],
            })
        );
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        await user.upload(inputDocumento(), odt);

        const avisos = await screen.findByRole("alert");
        expect(avisos).toHaveTextContent("Para completar o corregir");
        expect(avisos).toHaveTextContent("Tipo: no se reconoció el tipo de solicitud; selecciónelo");
        expect(avisos).not.toHaveTextContent("Para revisar");
    });

    it("pregunta antes de reemplazar lo que se ingresó", async () => {
        service.extraerSolicitud.mockResolvedValue(makeExtraccionSolicitud());
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        await user.type(origen(), "Mi origen");

        await user.upload(inputDocumento(), odt);
        let dialogo = await screen.findByRole("dialog");
        expect(dialogo).toHaveTextContent("¿Reemplazar los datos?");
        await user.click(within(dialogo).getByRole("button", { name: "Conservar" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(origen()).toHaveValue("Mi origen");

        await user.upload(inputDocumento(), odt);
        dialogo = await screen.findByRole("dialog");
        await user.click(within(dialogo).getByRole("button", { name: "Reemplazar" }));
        await waitFor(() => expect(origen()).toHaveValue("Juzgado Civil"));
    });

    it("muestra que está leyendo y permite cancelar", async () => {
        let resolver!: (extraccion: ExtraccionSolicitud) => void;
        service.extraerSolicitud.mockReturnValueOnce(new Promise((resolve) => (resolver = resolve)));
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);

        await user.upload(inputFotos(), fotos[0]);
        expect(screen.getByRole("status")).toHaveTextContent("Leyendo el documento...");
        expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Cargar por foto" })).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "Cancelar lectura" }));
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();

        resolver(makeExtraccionSolicitud());
        await waitFor(() => expect(service.extraerSolicitud).toHaveBeenCalledTimes(1));
        expect(origen()).toHaveValue("");
    });

    it("muestra el error si no se pudo leer", async () => {
        service.extraerSolicitud.mockRejectedValueOnce(new Error("No se pudo leer el archivo"));
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        await user.upload(inputDocumento(), odt);

        const alerta = await screen.findByRole("alert");
        expect(alerta).toHaveTextContent("No se pudo leer el documento");
        expect(alerta).toHaveTextContent("No se pudo leer el archivo");
        await user.click(within(alerta).getByRole("button", { name: /close/i }));
        await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    });

    it("los botones abren el selector de archivos", async () => {
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        const fotosClick = vi.spyOn(inputFotos() as HTMLInputElement, "click");
        const documentoClick = vi.spyOn(inputDocumento() as HTMLInputElement, "click");

        await user.click(screen.getByRole("button", { name: "Cargar por foto" }));
        await user.click(screen.getByRole("button", { name: "Cargar por PDF u ODT" }));
        expect(fotosClick).toHaveBeenCalled();
        expect(documentoClick).toHaveBeenCalled();
    });
});

describe("revisión de los expedientes leídos", () => {
    const conDudasYSinJuzgado = () =>
        makeExtraccionSolicitud({
            juzgados: [
                {
                    texto: "Jdo Florida 2do",
                    id_juzgado: null,
                    cantidad_expedientes: 1,
                    sugeridos: [{ id_juzgado: 4, numero: "1", nombre: "Juzgado Civil" }],
                },
            ],
            expedientes: [
                makeExtraccionSolicitud().expedientes[0],
                {
                    ...makeExtraccionSolicitud().expedientes[1],
                    juzgado: "Jdo Florida 2do",
                    id_juzgado: null,
                },
            ],
            borrador: {
                id_tipo: 2,
                origen: "Florida",
                expedientes: [{ id_expediente: 8, observaciones: "Caja 3" }, { iue: "2-1/2020" }],
            },
            errores: ['id_juzgado: no se pudo identificar el juzgado "Jdo Florida 2do"; selecciónelo'],
            advertencias: [],
        });

    async function cargar(extraccion = conDudasYSinJuzgado()) {
        service.extraerSolicitud.mockResolvedValueOnce(extraccion);
        const user = userEvent.setup();
        render(<NuevaSolicitudForm />);
        await user.upload(inputDocumento(), odt);
        await screen.findByText("Se completó el formulario con los datos del documento");
        return user;
    }

    it("marca los expedientes ya registrados y los nuevos", async () => {
        await cargar();
        expect(screen.getByText("Ya registrado")).toBeInTheDocument();
        expect(screen.getByText("Nuevo")).toBeInTheDocument();
        expect(screen.getByText(/Ya está registrado: se vincula a la solicitud/)).toBeInTheDocument();
        // El expediente con un dato dudoso se marca aunque esté plegado
        expect(screen.queryByText("Lectura dudosa")).toBeInTheDocument();
    });

    it("elige el juzgado sugerido para sus expedientes", async () => {
        const user = await cargar();
        const aviso = screen.getByText("No se identificó el juzgado «Jdo Florida 2do»").closest('[role="alert"]') as HTMLElement;
        expect(aviso).toHaveTextContent("se completa en el 1 expediente sin juzgado");
        // El error del juzgado no se repite en la lista de lo que falta corregir
        expect(screen.queryByText(/no se pudo identificar el juzgado/)).not.toBeInTheDocument();

        await user.click(within(aviso).getByRole("button", { name: "Juzgado Civil (Nº 1)" }));

        expect(screen.queryByText("No se identificó el juzgado «Jdo Florida 2do»")).not.toBeInTheDocument();
        await user.click(screen.getByText("Expediente 2"));
        expect(await screen.findAllByDisplayValue("Juzgado Civil (Nº 1)")).not.toHaveLength(0);
    });

    it("busca otro juzgado si no está entre los sugeridos", async () => {
        const user = await cargar();
        const aviso = screen.getByText("No se identificó el juzgado «Jdo Florida 2do»").closest('[role="alert"]') as HTMLElement;

        await user.type(within(aviso).getByRole("combobox", { name: "Buscar juzgado" }), "penal");
        await user.keyboard("{Enter}");

        expect(screen.queryByText("No se identificó el juzgado «Jdo Florida 2do»")).not.toBeInTheDocument();
    });

    it("avisa si el documento no indica el juzgado", async () => {
        const extraccion = conDudasYSinJuzgado();
        extraccion.juzgados[0] = { ...extraccion.juzgados[0], texto: null, sugeridos: [] };
        extraccion.expedientes[1] = { ...extraccion.expedientes[1], juzgado: null };
        await cargar(extraccion);
        expect(screen.getByText("El documento no indica el juzgado")).toBeInTheDocument();
        expect(screen.getByText("Búsquelo por su nombre:")).toBeInTheDocument();
    });

    it("marca la lectura dudosa y permite confirmarla", async () => {
        const user = await cargar();
        expect(screen.getByText("Lectura dudosa")).toBeInTheDocument();

        await user.click(screen.getByText("Expediente 2"));
        expect(await screen.findByText(/Lectura dudosa \(60%\), compárelo con el original/)).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "IUE del expediente 2 es correcto" }));

        expect(screen.queryByText(/Lectura dudosa/)).not.toBeInTheDocument();
    });

    it("al cambiar los datos de un registrado pasa a nuevo", async () => {
        const user = await cargar();
        const ficha = screen.getByDisplayValue("F-8");
        await user.clear(ficha);
        await user.type(ficha, "F-9");
        expect(screen.queryByText("Ya registrado")).not.toBeInTheDocument();
        expect(screen.getAllByText("Nuevo")).toHaveLength(2);
    });
});
