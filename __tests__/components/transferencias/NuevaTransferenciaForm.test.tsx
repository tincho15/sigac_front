import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NuevaTransferenciaForm from "@/components/transferencias/NuevaTransferenciaForm";
import { SessionExpiredError } from "@/services/solicitudes/solicitudService";
import { TransferenciaServiceError } from "@/services/transferencias/transferenciaService";
import type { ExtraccionTransferencia } from "@/types/transferencia";
import { authState, resetAuth } from "../../helpers/auth";
import { makeExtraccion } from "../../helpers/fixtures";
import { elegirJuzgado, JUZGADOS, resetJuzgados } from "../../helpers/juzgados";

vi.mock("@/components/auth/AuthContext", () => import("../../helpers/auth"));
vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

const service = vi.hoisted(() => ({ extraerTransferencia: vi.fn(), createTransferencia: vi.fn() }));
vi.mock("@/services/transferencias/transferenciaService", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...service,
}));

const getNombresFuncionarios = vi.hoisted(() => vi.fn());
vi.mock("@/services/users/userService", () => ({ getNombresFuncionarios }));

const archivo = new File(["x"], "relacionado.ods");

beforeEach(() => {
    resetAuth();
    resetJuzgados();
    service.extraerTransferencia.mockReset();
    service.createTransferencia.mockReset();
    getNombresFuncionarios.mockReset().mockResolvedValue(["Ana Pérez", "Bruno Díaz"]);
});

const inputArchivo = () => screen.getByLabelText("Archivo del relacionado");

async function cargar(extraccion: ExtraccionTransferencia = makeExtraccion()) {
    service.extraerTransferencia.mockResolvedValueOnce(extraccion);
    const user = userEvent.setup();
    render(<NuevaTransferenciaForm />);
    await user.upload(inputArchivo(), archivo);
    await screen.findByText("Datos de la transferencia");
    return user;
}

const confirmar = () => screen.getByRole("button", { name: "Confirmar transferencia" });

describe("elección del archivo", () => {
    it("muestra los errores y permite cerrarlos", async () => {
        service.extraerTransferencia.mockRejectedValueOnce(new TransferenciaServiceError(["Ilegible", "Sin tablas"]));
        const user = userEvent.setup();
        render(<NuevaTransferenciaForm />);
        await user.upload(inputArchivo(), archivo);

        const alert = await screen.findByRole("alert");
        expect(within(alert).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
            "Ilegible",
            "Sin tablas",
        ]);
        await user.click(within(alert).getByRole("button", { name: /close/i }));
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("recibe el archivo arrastrado y avisa mientras lo lee", async () => {
        let resolver!: (valor: ExtraccionTransferencia) => void;
        service.extraerTransferencia.mockReturnValueOnce(new Promise((resolve) => (resolver = resolve)));
        render(<NuevaTransferenciaForm />);

        const zona = screen.getByText("Arrastre el archivo hasta aquí").parentElement!;
        fireEvent.dragOver(zona);
        fireEvent.dragLeave(zona);
        fireEvent.drop(zona, { dataTransfer: { files: [archivo] } });

        expect(screen.getByRole("status")).toHaveTextContent("Leyendo el archivo...");
        // Mientras lee no recibe otro
        fireEvent.drop(zona, { dataTransfer: { files: [archivo] } });
        expect(service.extraerTransferencia).toHaveBeenCalledTimes(1);

        resolver(makeExtraccion());
        expect(await screen.findByText("relacionado.ods")).toBeInTheDocument();
    });

    it("el botón abre el selector de archivos", async () => {
        render(<NuevaTransferenciaForm />);
        const click = vi.spyOn(inputArchivo() as HTMLInputElement, "click");
        await userEvent.click(screen.getByRole("button", { name: "Seleccionar archivo" }));
        expect(click).toHaveBeenCalled();
    });
});

describe("revisión", () => {
    it("muestra lo leído, las advertencias y el estado de cada expediente", async () => {
        await cargar(
            makeExtraccion({
                expedientes: [{ id_expediente: 8 }, { id_expediente: null }],
                advertencias: ["fecha: dudosa", "expedientes[1].ficha: ilegible"],
            })
        );
        expect(screen.getByRole("alert")).toHaveTextContent("Fecha: dudosa");
        expect(screen.getByText("En el archivo: Juzgado Civil, Montevideo")).toBeInTheDocument();
        expect(screen.getByLabelText("Funcionario que recibe")).toHaveValue("Ana Pérez");
        expect(screen.getByLabelText("Fecha")).toHaveValue("2024-05-10");
        expect(screen.getByLabelText("IUE del expediente 1")).toHaveValue("2-1/2020");
        expect(screen.getByText("Registrado")).toBeInTheDocument();
        expect(screen.getByText("Ficha: ilegible")).toBeInTheDocument();
        expect(screen.getByText("Para revisar: 1. Con errores: 0.")).toBeInTheDocument();
    });

    it("corrige los datos y registra la transferencia", async () => {
        const user = await cargar();
        const receptor = screen.getByLabelText("Funcionario que recibe");
        await user.clear(receptor);
        await user.type(receptor, "bru");
        await user.click(await screen.findByRole("option", { name: "Bruno Díaz" }));
        fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "" } });
        expect(screen.getByText("Vacía: se usa la de hoy")).toBeInTheDocument();
        await user.type(screen.getByLabelText("Observaciones"), " y 2");
        await user.type(screen.getByLabelText("Ficha del expediente 1"), "F-1");
        await user.click(screen.getByRole("button", { name: "Quitar expediente 2" }));

        service.createTransferencia.mockResolvedValueOnce({
            id_transferencia: 3,
            fecha: "2024-05-10",
            usuario_receptor: "Bruno Díaz",
            juzgado: JUZGADOS[0],
            expedientes: [{ id_expediente: 1 }],
        });
        await user.click(confirmar());

        expect(await screen.findByText("Transferencia 3 registrada")).toBeInTheDocument();
        expect(screen.getByText("1 expediente de Juzgado Civil. Recibió: Bruno Díaz.")).toBeInTheDocument();
        expect(service.createTransferencia).toHaveBeenCalledWith({
            id_juzgado: 4,
            usuario_receptor: "Bruno Díaz",
            fecha: undefined,
            observaciones: "Caja 1 y 2",
            expedientes: [{ iue: "2-1/2020", ficha: "F-1", nro_archivo: undefined, observaciones: undefined }],
        });

        expect(screen.getByRole("link", { name: "Ir al listado" })).toHaveAttribute("href", "/transferencias");
        await user.click(screen.getByRole("button", { name: "Cargar otra transferencia" }));
        expect(screen.getByText("Arrastre el archivo hasta aquí")).toBeInTheDocument();
    });

    it("deshabilita el formulario mientras registra y muestra los errores", async () => {
        const user = await cargar();
        let rechazar!: (error: Error) => void;
        service.createTransferencia.mockReturnValueOnce(new Promise((_, reject) => (rechazar = reject)));
        await user.click(confirmar());
        expect(screen.getByRole("button", { name: "Registrando..." })).toBeDisabled();
        expect(screen.getByLabelText("Fecha")).toBeDisabled();

        rechazar(new TransferenciaServiceError(["expedientes[0] ya está registrado en otro juzgado"]));
        expect(await screen.findByText("Ya está registrado en otro juzgado")).toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent("Corrija los expedientes marcados");
    });

    it("resume lo que falta al confirmar", async () => {
        const user = await cargar(
            makeExtraccion({
                borrador: { expedientes: [] },
                juzgado_extraido: null,
                departamento_extraido: null,
            })
        );
        expect(screen.getByText("El archivo no indica el juzgado")).toBeInTheDocument();
        await user.click(confirmar());
        expect(within(screen.getByRole("alert")).getAllByRole("listitem")).toHaveLength(3);
        expect(service.createTransferencia).not.toHaveBeenCalled();
    });

    it("pide confirmación antes de descartar", async () => {
        const user = await cargar();
        await user.click(screen.getByRole("button", { name: "Descartar" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(screen.getByText("Datos de la transferencia")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Descartar" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Descartar" }));
        expect(await screen.findByText("Arrastre el archivo hasta aquí")).toBeInTheDocument();
    });
});

describe("juzgado que envía", () => {
    it("elige uno de los sugeridos", async () => {
        const extraccion = makeExtraccion({ juzgados_sugeridos: JUZGADOS.slice(0, 2) });
        delete extraccion.borrador.id_juzgado;
        const user = await cargar(extraccion);

        service.extraerTransferencia.mockResolvedValueOnce(makeExtraccion());
        await user.click(screen.getByRole("combobox", { name: /Juzgado que envía/ }));
        await user.click(await screen.findByRole("option", { name: "Juzgado Letrado de Paz" }));

        await waitFor(() => expect(service.extraerTransferencia).toHaveBeenLastCalledWith(archivo, 5));
        await waitFor(() =>
            expect(screen.getByRole("combobox", { name: /Juzgado que envía/ })).toHaveTextContent(
                "Juzgado Letrado de Paz"
            )
        );
    });

    it("busca otro por nombre y lo pasa al selector si es válido", async () => {
        const user = await cargar();
        await user.click(screen.getByRole("combobox", { name: /Juzgado que envía/ }));
        await user.click(await screen.findByRole("option", { name: /Otro juzgado/ }));

        service.extraerTransferencia
            .mockRejectedValueOnce(new TransferenciaServiceError(["Juzgado inválido"]))
            .mockResolvedValueOnce(makeExtraccion());
        await elegirJuzgado(user, "letrado");
        expect(await screen.findByText("Juzgado inválido")).toBeInTheDocument();

        await elegirJuzgado(user, "penal");
        await waitFor(() => expect(screen.queryByLabelText("Buscar juzgado")).not.toBeInTheDocument());
        expect(screen.getByRole("combobox", { name: /Juzgado que envía/ })).toHaveTextContent(
            "Trib. Apel. Penal (Nº 2)"
        );
    });
});

describe("funcionario que recibe", () => {
    it("permite escribir el nombre si no se pudo obtener el listado", async () => {
        getNombresFuncionarios.mockReset().mockRejectedValue(new Error("x"));
        await cargar();
        expect(await screen.findByText(/No se pudo obtener el listado de funcionarios/)).toBeInTheDocument();
        expect(authState.logout).not.toHaveBeenCalled();
    });

    it("cierra la sesión si venció", async () => {
        getNombresFuncionarios.mockReset().mockRejectedValue(new SessionExpiredError());
        await cargar();
        await waitFor(() => expect(authState.logout).toHaveBeenCalled());
    });
});
