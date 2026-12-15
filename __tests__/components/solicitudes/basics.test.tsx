import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import EstadoChip, { getEstadoColors } from "@/components/solicitudes/EstadoChip";
import EstadoEditor from "@/components/solicitudes/EstadoEditor";
import SolicitudesFiltros from "@/components/solicitudes/SolicitudesFiltros";
import SolicitudesTable from "@/components/solicitudes/SolicitudesTable";
import { makeSolicitud } from "../../helpers/fixtures";
import { elegirJuzgado, getSelects } from "../../helpers/juzgados";

vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

describe("EstadoChip", () => {
    it("usa los colores del estado sin distinguir mayúsculas", () => {
        expect(getEstadoColors("pendiente")).toEqual({ background: "#FFF4E0", color: "#A86400" });
        expect(getEstadoColors("Otro")).toEqual({ background: "#F1F3F5", color: "#64748B" });
        render(<EstadoChip nombre="Finalizada" size="medium" />);
        expect(screen.getByText("Finalizada")).toBeInTheDocument();
    });
});

describe("EstadoEditor", () => {
    const estado = { id_estado: 1, nombre: "Pendiente" };

    it("muestra el chip y empieza la edición", async () => {
        const onStartEdit = vi.fn();
        render(
            <EstadoEditor estado={estado} editing={false} onStartEdit={onStartEdit} onCancel={vi.fn()} onConfirm={vi.fn()} />
        );
        expect(screen.getByText("Pendiente")).toBeInTheDocument();
        await userEvent.click(screen.getByLabelText("Editar estado"));
        expect(onStartEdit).toHaveBeenCalled();
    });

    it("confirma el nuevo estado y permite cancelar", async () => {
        let resolve!: () => void;
        const onConfirm = vi.fn(() => new Promise<void>((r) => (resolve = r)));
        const onCancel = vi.fn();
        render(<EstadoEditor estado={estado} editing onStartEdit={vi.fn()} onCancel={onCancel} onConfirm={onConfirm} />);

        expect(screen.getByLabelText("Confirmar cambio de estado")).toBeDisabled();
        await userEvent.click(screen.getByRole("combobox"));
        await userEvent.click(await screen.findByRole("option", { name: "Finalizada" }));
        await userEvent.click(screen.getByLabelText("Confirmar cambio de estado"));

        expect(onConfirm).toHaveBeenCalledWith(3);
        expect(screen.getByLabelText("Guardando")).toBeInTheDocument();
        resolve();
        await waitFor(() => expect(screen.getByLabelText("Cancelar cambio de estado")).toBeInTheDocument());

        await userEvent.click(screen.getByLabelText("Cancelar cambio de estado"));
        expect(onCancel).toHaveBeenCalled();
    });
});

describe("SolicitudesTable", () => {
    const solicitudes = [
        makeSolicitud({ id_solicitud: 1, cantidad_expedientes: 1 }),
        makeSolicitud({ id_solicitud: 2, asignado: { id_usuario: 2, nombre: "Bruno" } }),
    ];

    it("lista las solicitudes con su asignación", async () => {
        const onAssign = vi.fn();
        render(<SolicitudesTable solicitudes={solicitudes} onUpdateEstado={vi.fn()} onAssign={onAssign} />);

        expect(screen.getByText("1 expediente")).toBeInTheDocument();
        expect(screen.getByText("2 expedientes")).toBeInTheDocument();
        expect(screen.getByText("Sin asignar")).toBeInTheDocument();
        expect(screen.getByText("Bruno")).toBeInTheDocument();
        expect(screen.getAllByRole("link", { name: "Ver detalle" })[1]).toHaveAttribute("href", "/solicitudes/2");

        await userEvent.click(screen.getByRole("button", { name: "Asignar" }));
        expect(onAssign).toHaveBeenCalledWith(solicitudes[0]);
        await userEvent.click(screen.getByRole("button", { name: "Reasignar" }));
        expect(onAssign).toHaveBeenCalledWith(solicitudes[1]);
    });

    it("edita el estado de una fila por vez y cierra la edición al terminar", async () => {
        // Según su contrato, onUpdateEstado resuelve siempre (con éxito o no)
        const onUpdateEstado = vi.fn().mockResolvedValueOnce(undefined);
        render(<SolicitudesTable solicitudes={solicitudes} onUpdateEstado={onUpdateEstado} />);
        expect(screen.queryByRole("button", { name: "Asignar" })).not.toBeInTheDocument();

        const [first, second] = screen.getAllByLabelText("Editar estado");
        await userEvent.click(first);
        expect(screen.getAllByLabelText("Editar estado")).toHaveLength(1);
        await userEvent.click(second);
        expect(screen.getAllByLabelText("Editar estado")).toHaveLength(1);

        await userEvent.click(screen.getByLabelText("Cancelar cambio de estado"));
        expect(screen.getAllByLabelText("Editar estado")).toHaveLength(2);

        await userEvent.click(screen.getAllByLabelText("Editar estado")[0]);
        await userEvent.click(screen.getByRole("combobox"));
        await userEvent.click(await screen.findByRole("option", { name: "En Proceso" }));
        await userEvent.click(screen.getByLabelText("Confirmar cambio de estado"));
        await waitFor(() => expect(screen.getAllByLabelText("Editar estado")).toHaveLength(2));
        expect(onUpdateEstado).toHaveBeenCalledWith(1, 2);
    });
});

describe("SolicitudesFiltros", () => {
    function renderFiltros(disabled = false) {
        const onBuscar = vi.fn();
        const onLimpiar = vi.fn();
        const utils = render(<SolicitudesFiltros disabled={disabled} onBuscar={onBuscar} onLimpiar={onLimpiar} />);
        return { ...utils, onBuscar, onLimpiar };
    }

    it("exige al menos un dato", async () => {
        const { onBuscar } = renderFiltros();
        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(screen.getByRole("alert")).toHaveTextContent("Debe completar los datos");
        expect(onBuscar).not.toHaveBeenCalled();

        await userEvent.type(screen.getByPlaceholderText("Número"), "1");
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("valida el formato de cada campo", async () => {
        const { onBuscar } = renderFiltros();
        await userEvent.type(screen.getByPlaceholderText("Número"), "0");
        await userEvent.type(screen.getByPlaceholderText("2-12345/2024"), "abc");
        fireEvent.change(screen.getByPlaceholderText("Número de archivo"), { target: { value: "n".repeat(51) } });
        const [desde, hasta] = document.querySelectorAll<HTMLInputElement>('input[type="date"]');
        fireEvent.change(desde, { target: { value: "2026-02-01" } });
        fireEvent.change(hasta, { target: { value: "2026-01-01" } });
        expect(desde).toHaveAttribute("max", "2026-01-01");
        expect(hasta).toHaveAttribute("min", "2026-02-01");

        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(screen.getByText("Debe ser un número entero positivo")).toBeInTheDocument();
        expect(screen.getByText(/Formato sede-numero/)).toBeInTheDocument();
        expect(screen.getByText("Hasta 50 caracteres")).toBeInTheDocument();
        expect(screen.getByText("No puede ser anterior a la fecha desde")).toBeInTheDocument();
        expect(onBuscar).not.toHaveBeenCalled();
    });

    it("busca con los filtros normalizados y limpia", async () => {
        const { onBuscar, onLimpiar } = renderFiltros();
        await userEvent.type(screen.getByPlaceholderText("Número"), " 12 ");
        await userEvent.type(screen.getByPlaceholderText("2-12345/2024"), "2-1 /2024");
        await userEvent.type(screen.getByPlaceholderText("Número de archivo"), " 10/2020 ");
        await elegirJuzgado(userEvent.setup(), "civil");
        expect(screen.getByLabelText("Buscar juzgado")).toHaveValue("Juzgado Civil (Nº 1)");
        const [desde, hasta] = document.querySelectorAll<HTMLInputElement>('input[type="date"]');
        fireEvent.change(desde, { target: { value: "2026-01-01" } });
        fireEvent.change(hasta, { target: { value: "2026-01-31" } });

        expect(screen.getByText("Todos los estados")).toBeInTheDocument();
        await userEvent.click(getSelects()[0]);
        const listbox = await screen.findByRole("listbox");
        await userEvent.click(within(listbox).getByRole("option", { name: "Pendiente" }));
        await userEvent.click(within(listbox).getByRole("option", { name: "Finalizada" }));
        await userEvent.keyboard("{Escape}");
        expect(getSelects()[0]).toHaveTextContent("Pendiente, Finalizada");

        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(onBuscar).toHaveBeenCalledWith({
            id_solicitud: 12,
            id_estado: [1, 3],
            fecha_desde: "2026-01-01",
            fecha_hasta: "2026-01-31",
            iue: "2-1/2024",
            nro_archivo: "10/2020",
            id_juzgado: 4,
        });

        await userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
        expect(onLimpiar).toHaveBeenCalled();
        expect(screen.getByPlaceholderText("Número")).toHaveValue("");
        expect(screen.getByLabelText("Buscar juzgado")).toHaveValue("");
    });

    it("busca solo por estado", async () => {
        const { onBuscar } = renderFiltros();
        await userEvent.click(getSelects()[0]);
        await userEvent.click(await screen.findByRole("option", { name: "En Proceso" }));
        await userEvent.keyboard("{Escape}");
        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(onBuscar).toHaveBeenCalledWith({ id_estado: [2] });
    });

    it("se deshabilita mientras carga", () => {
        renderFiltros(true);
        expect(screen.getByRole("button", { name: "Buscar" })).toBeDisabled();
        expect(screen.getByPlaceholderText("Número")).toBeDisabled();
        expect(screen.getByLabelText("Buscar juzgado")).toBeDisabled();
    });
});
