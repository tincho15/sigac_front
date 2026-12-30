import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ExpedientesFiltros from "@/components/expedientes/ExpedientesFiltros";
import ExpedientesList from "@/components/expedientes/ExpedientesList";
import ExpedientesTable from "@/components/expedientes/ExpedientesTable";
import { makeExpedienteListItem } from "../../helpers/fixtures";
import { mockFetch, mockResponse } from "../../helpers/fetch";
import { elegirJuzgado, JUZGADOS, resetJuzgados } from "../../helpers/juzgados";

vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout: vi.fn() }) }));

const listHook = vi.hoisted(() => ({}) as Record<string, unknown>);
vi.mock("@/hooks/useExpedientes", () => ({ default: () => listHook }));

beforeEach(() => {
    resetJuzgados();
    Object.assign(listHook, {
        status: "loading",
        expedientes: [],
        total: 0,
        page: 1,
        pageSize: 10,
        hayFiltros: false,
        nextPage: vi.fn(),
        previousPage: vi.fn(),
        retry: vi.fn(),
        aplicarFiltros: vi.fn(),
    });
});

describe("ExpedientesFiltros", () => {
    function renderFiltros() {
        const onBuscar = vi.fn();
        const onLimpiar = vi.fn();
        render(<ExpedientesFiltros onBuscar={onBuscar} onLimpiar={onLimpiar} />);
        return { onBuscar, onLimpiar, user: userEvent.setup() };
    }

    it("pide al menos un dato, sin contar los espacios", async () => {
        const { onBuscar, user } = renderFiltros();
        await user.type(screen.getByLabelText("Ficha"), "  ");
        await user.click(screen.getByRole("button", { name: "Buscar" }));
        expect(screen.getByText("Debe completar los datos")).toBeInTheDocument();
        expect(onBuscar).not.toHaveBeenCalled();
    });

    it("el desplegable ofrece todos los juzgados", async () => {
        const { user } = renderFiltros();
        await user.click(screen.getByRole("combobox", { name: "Buscar juzgado" }));
        expect(screen.getAllByRole("option")).toHaveLength(JUZGADOS.length);
    });

    it("busca por todos los datos, aunque estén incompletos, y limpia los filtros", async () => {
        const { onBuscar, onLimpiar, user } = renderFiltros();
        await user.type(screen.getByLabelText("IUE"), " 2-12 ");
        await user.type(screen.getByLabelText("Nro. de archivo"), "100");
        await user.type(screen.getByLabelText("Ficha"), "F-1");
        await elegirJuzgado(user, "civil");
        await user.click(screen.getByRole("button", { name: "Buscar" }));
        expect(onBuscar).toHaveBeenCalledWith({
            iue: "2-12",
            nro_archivo: "100",
            ficha: "F-1",
            id_juzgado: 4,
        });

        await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
        expect(onLimpiar).toHaveBeenCalled();
        expect(screen.getByLabelText("IUE")).toHaveValue("");
        expect(screen.getByLabelText("Buscar juzgado")).toHaveValue("");
    });
});

describe("ExpedientesTable", () => {
    it("muestra los datos de cada expediente y un guion en los que faltan", () => {
        render(
            <ExpedientesTable
                expedientes={[
                    makeExpedienteListItem(),
                    makeExpedienteListItem({ id_expediente: 2, iue: null, ficha: null }),
                ]}
            />
        );

        const [, completo, incompleto] = screen.getAllByRole("row");
        const celdas = (fila: HTMLElement) =>
            within(fila).getAllByRole("cell").map((celda) => celda.textContent);
        expect(celdas(completo)).toEqual(["2-12345/2024", "100/2020", "F-1", "Juzgado Civil (Nº 1)"]);
        expect(celdas(incompleto)).toEqual(["—", "100/2020", "—", "Juzgado Civil (Nº 1)"]);
    });
});

describe("ExpedientesList", () => {
    it("muestra la carga con los filtros deshabilitados", () => {
        render(<ExpedientesList />);
        expect(screen.getByRole("status")).toHaveTextContent("Cargando expedientes...");
        expect(screen.getByRole("button", { name: "Buscar" })).toBeDisabled();
    });

    it("muestra los errores y permite reintentar", async () => {
        listHook.status = "error";
        const { rerender } = render(<ExpedientesList />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar los expedientes");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(listHook.retry).toHaveBeenCalled();

        listHook.hayFiltros = true;
        rerender(<ExpedientesList />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron buscar los expedientes");
    });

    it("muestra el listado vacío con y sin filtros", () => {
        listHook.status = "success";
        const { rerender } = render(<ExpedientesList />);
        expect(screen.getByText("No hay expedientes registrados para mostrar")).toBeInTheDocument();

        listHook.hayFiltros = true;
        rerender(<ExpedientesList />);
        expect(screen.getByText("No se encontraron expedientes para los datos ingresados")).toBeInTheDocument();
    });

    it("lista, pagina y filtra", async () => {
        Object.assign(listHook, {
            status: "success",
            total: 25,
            page: 2,
            expedientes: [makeExpedienteListItem()],
        });
        const user = userEvent.setup();
        render(<ExpedientesList />);

        expect(screen.getByText("2-12345/2024")).toBeInTheDocument();
        expect(screen.getByText("11-20 de 25")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: /next page/i }));
        expect(listHook.nextPage).toHaveBeenCalled();
        await user.click(screen.getByRole("button", { name: /previous page/i }));
        expect(listHook.previousPage).toHaveBeenCalled();

        await user.type(screen.getByLabelText("Ficha"), "F-1");
        await user.click(screen.getByRole("button", { name: "Buscar" }));
        expect(listHook.aplicarFiltros).toHaveBeenCalledWith({ ficha: "F-1" });
        await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
        expect(listHook.aplicarFiltros).toHaveBeenLastCalledWith({});
    });

    it("edita un expediente, avisa y recarga el listado", async () => {
        Object.assign(listHook, {
            status: "success",
            total: 1,
            expedientes: [makeExpedienteListItem()],
        });
        const fetchMock = mockFetch(mockResponse({ id_expediente: 1 }));
        const user = userEvent.setup();
        render(<ExpedientesList />);

        await user.click(screen.getByRole("button", { name: "Editar expediente 2-12345/2024" }));
        const ficha = within(screen.getByRole("dialog")).getByLabelText("Ficha");
        await user.type(ficha, "2");
        await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

        expect(await screen.findByText("Expediente actualizado correctamente")).toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(listHook.retry).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });
});
