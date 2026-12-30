import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TransferenciasFiltros from "@/components/transferencias/TransferenciasFiltros";
import TransferenciasList from "@/components/transferencias/TransferenciasList";
import TransferenciasTable from "@/components/transferencias/TransferenciasTable";
import { makeTransferenciaListItem } from "../../helpers/fixtures";
import { elegirJuzgado, resetJuzgados } from "../../helpers/juzgados";
import { resetNavigation } from "../../helpers/navigation";

vi.mock("next/navigation", () => import("../../helpers/navigation"));
vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

const listHook = vi.hoisted(() => ({
    status: "loading",
    transferencias: [] as unknown[],
    total: 0,
    page: 1,
    pageSize: 10,
    nextPage: vi.fn(),
    previousPage: vi.fn(),
    retry: vi.fn(),
    hayFiltros: false,
    aplicarFiltros: vi.fn(),
}));
vi.mock("@/hooks/useTransferencias", () => ({ default: () => listHook }));

const exportacionHook = vi.hoisted(() => ({
    exportando: null as number | null,
    error: "",
    exportar: vi.fn(),
    cerrarError: vi.fn(),
}));
vi.mock("@/hooks/useExportarTransferencia", () => ({ default: () => exportacionHook }));

beforeEach(() => {
    resetJuzgados();
    resetNavigation("/transferencias");
    Object.assign(listHook, {
        status: "loading",
        transferencias: [],
        total: 0,
        page: 1,
        hayFiltros: false,
        nextPage: vi.fn(),
        previousPage: vi.fn(),
        retry: vi.fn(),
        aplicarFiltros: vi.fn(),
    });
    Object.assign(exportacionHook, {
        exportando: null,
        error: "",
        exportar: vi.fn(),
        cerrarError: vi.fn(),
    });
});

const fechas = () => document.querySelectorAll<HTMLInputElement>('input[type="date"]');

describe("TransferenciasFiltros", () => {
    function renderFiltros(disabled = false) {
        const onBuscar = vi.fn();
        const onLimpiar = vi.fn();
        render(<TransferenciasFiltros disabled={disabled} onBuscar={onBuscar} onLimpiar={onLimpiar} />);
        return { onBuscar, onLimpiar };
    }

    it("pide al menos un dato", async () => {
        const { onBuscar } = renderFiltros();
        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(screen.getByText("Debe completar los datos")).toBeInTheDocument();
        expect(onBuscar).not.toHaveBeenCalled();
    });

    it("no acepta una fecha hasta anterior a la fecha desde", async () => {
        const { onBuscar } = renderFiltros();
        const [desde, hasta] = fechas();
        fireEvent.change(desde, { target: { value: "2026-02-01" } });
        fireEvent.change(hasta, { target: { value: "2026-01-31" } });
        expect(desde).toHaveAttribute("max", "2026-01-31");
        expect(hasta).toHaveAttribute("min", "2026-02-01");

        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(screen.getByText("No puede ser anterior a la fecha desde")).toBeInTheDocument();
        expect(onBuscar).not.toHaveBeenCalled();

        // Al corregir el campo se quita el error
        fireEvent.change(hasta, { target: { value: "2026-02-28" } });
        expect(screen.queryByText("No puede ser anterior a la fecha desde")).not.toBeInTheDocument();
    });

    it("busca por juzgado y fechas, y limpia los filtros", async () => {
        const { onBuscar, onLimpiar } = renderFiltros();
        await elegirJuzgado(userEvent.setup(), "civil");
        const [desde, hasta] = fechas();
        fireEvent.change(desde, { target: { value: "2026-01-01" } });
        fireEvent.change(hasta, { target: { value: "2026-01-31" } });

        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(onBuscar).toHaveBeenCalledWith({
            id_juzgado: 4,
            fecha_desde: "2026-01-01",
            fecha_hasta: "2026-01-31",
        });

        await userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
        expect(onLimpiar).toHaveBeenCalled();
        expect(screen.getByLabelText("Buscar juzgado")).toHaveValue("");
        expect(fechas()[0]).toHaveValue("");
    });

    it("busca solo por una fecha", async () => {
        const { onBuscar } = renderFiltros();
        fireEvent.change(fechas()[1], { target: { value: "2026-03-10" } });
        await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
        expect(onBuscar).toHaveBeenCalledWith({ fecha_hasta: "2026-03-10" });
    });

    it("se deshabilita mientras carga", () => {
        renderFiltros(true);
        expect(screen.getByRole("button", { name: "Buscar" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Limpiar filtros" })).toBeDisabled();
        expect(fechas()[0]).toBeDisabled();
        expect(screen.getByLabelText("Buscar juzgado")).toBeDisabled();
    });
});

describe("TransferenciasTable", () => {
    it("muestra los datos de cada transferencia", () => {
        render(
            <TransferenciasTable
                transferencias={[
                    makeTransferenciaListItem({ id_transferencia: 7, cantidad_expedientes: 1 }),
                    makeTransferenciaListItem({
                        id_transferencia: 8,
                        juzgado: { id_juzgado: 5, numero: "", nombre: "Juzgado Letrado de Paz" },
                    }),
                ]}
            />
        );

        expect(screen.getByText("#7")).toBeInTheDocument();
        expect(screen.getByText("1 expediente")).toBeInTheDocument();
        expect(screen.getByText("3 expedientes")).toBeInTheDocument();
        expect(screen.getByText("Juzgado Civil (Nº 1)")).toBeInTheDocument();
        expect(screen.getByText("Juzgado Letrado de Paz")).toBeInTheDocument();
        expect(screen.getAllByText("Bruno Díaz")).toHaveLength(2);
        expect(screen.getAllByText("Ana Pérez")).toHaveLength(2);
        expect(screen.getAllByText("10/05/2024")).toHaveLength(2);
    });
});

describe("TransferenciasList", () => {
    it("muestra la carga y el botón para cargar una transferencia", () => {
        render(<TransferenciasList />);
        expect(screen.getByRole("status")).toHaveTextContent("Cargando transferencias...");
        expect(screen.getByRole("link", { name: "Cargar transferencia" })).toHaveAttribute(
            "href",
            "/transferencias/nueva"
        );
        expect(screen.getByRole("button", { name: "Buscar" })).toBeDisabled();
    });

    it("muestra los errores y permite reintentar", async () => {
        listHook.status = "error";
        const { rerender } = render(<TransferenciasList />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar las transferencias");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(listHook.retry).toHaveBeenCalled();

        listHook.hayFiltros = true;
        rerender(<TransferenciasList />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron buscar las transferencias");
    });

    it("muestra el listado vacío con y sin filtros", () => {
        listHook.status = "success";
        const { rerender } = render(<TransferenciasList />);
        expect(screen.getByText("No hay transferencias registradas para mostrar")).toBeInTheDocument();

        listHook.hayFiltros = true;
        rerender(<TransferenciasList />);
        expect(screen.getByText("No se encontraron transferencias para los datos ingresados")).toBeInTheDocument();
    });

    it("lista, pagina y filtra", async () => {
        Object.assign(listHook, {
            status: "success",
            total: 25,
            page: 2,
            transferencias: [makeTransferenciaListItem({ id_transferencia: 12 })],
        });
        const user = userEvent.setup();
        render(<TransferenciasList />);

        expect(screen.getByText("#12")).toBeInTheDocument();
        expect(screen.getByText("11-20 de 25")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: /next page/i }));
        expect(listHook.nextPage).toHaveBeenCalled();
        await user.click(screen.getByRole("button", { name: /previous page/i }));
        expect(listHook.previousPage).toHaveBeenCalled();

        fireEvent.change(fechas()[0], { target: { value: "2026-01-01" } });
        await user.click(screen.getByRole("button", { name: "Buscar" }));
        expect(listHook.aplicarFiltros).toHaveBeenCalledWith({ fecha_desde: "2026-01-01" });
        await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
        expect(listHook.aplicarFiltros).toHaveBeenLastCalledWith({});
    });
});

describe("exportación de transferencias", () => {
    const exportar = (id: number) =>
        screen.getByRole("button", { name: `Exportar transferencia #${id} en CSV` });

    it("la tabla no ofrece exportar si no se indica cómo", () => {
        render(<TransferenciasTable transferencias={[makeTransferenciaListItem()]} />);
        expect(screen.queryByRole("button", { name: /Exportar transferencia/ })).not.toBeInTheDocument();
    });

    it("exporta la transferencia de la fila", async () => {
        Object.assign(listHook, {
            status: "success",
            total: 2,
            transferencias: [
                makeTransferenciaListItem({ id_transferencia: 4 }),
                makeTransferenciaListItem({ id_transferencia: 5 }),
            ],
        });
        render(<TransferenciasList />);

        expect(exportar(4)).toHaveTextContent("Exportar CSV");
        await userEvent.click(exportar(5));
        expect(exportacionHook.exportar).toHaveBeenCalledWith(5);
    });

    it("mientras exporta una, muestra su avance y no deja exportar otra", () => {
        Object.assign(listHook, {
            status: "success",
            total: 2,
            transferencias: [
                makeTransferenciaListItem({ id_transferencia: 4 }),
                makeTransferenciaListItem({ id_transferencia: 5 }),
            ],
        });
        exportacionHook.exportando = 4;
        render(<TransferenciasList />);

        expect(exportar(4)).toHaveTextContent("Exportando...");
        expect(exportar(4)).toHaveAttribute("aria-busy", "true");
        expect(exportar(4)).toBeDisabled();
        expect(exportar(5)).toBeDisabled();
        expect(exportar(5)).toHaveTextContent("Exportar CSV");
    });

    it("muestra el error y permite cerrarlo", async () => {
        Object.assign(listHook, {
            status: "success",
            total: 1,
            transferencias: [makeTransferenciaListItem({ id_transferencia: 4 })],
        });
        exportacionHook.error = "Error al exportar archivo, intente nuevamente";
        render(<TransferenciasList />);

        const alerta = screen.getByRole("alert");
        expect(alerta).toHaveTextContent("Error al exportar archivo, intente nuevamente");
        await userEvent.click(screen.getByRole("button", { name: /close/i }));
        expect(exportacionHook.cerrarError).toHaveBeenCalled();
    });
});
