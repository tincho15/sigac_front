import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Metricas from "@/components/metricas/Metricas";
import MetricasFiltroFechas from "@/components/metricas/MetricasFiltroFechas";
import MetricasPorFuncionario from "@/components/metricas/MetricasPorFuncionario";
import MetricasSolicitudes from "@/components/metricas/MetricasSolicitudes";

const general = vi.hoisted(() => ({
    status: "loading",
    metricas: null as unknown,
    error: "",
    retry: vi.fn(),
}));
vi.mock("@/hooks/useMetricasSolicitudes", () => ({ default: () => general }));

const porFuncionario = vi.hoisted(() => ({ status: "loading", filas: [] as unknown[], retry: vi.fn() }));
vi.mock("@/hooks/useMetricasPorFuncionario", () => ({ default: () => porFuncionario }));

const estados = [
    { id_estado: 1, nombre: "Pendiente", cantidad: 2 },
    { id_estado: 2, nombre: "En Proceso", cantidad: 1 },
    { id_estado: 3, nombre: "Finalizada", cantidad: 0 },
];

beforeEach(() => {
    Object.assign(general, { status: "loading", metricas: null, error: "" });
    Object.assign(porFuncionario, { status: "loading", filas: [] });
    general.retry.mockReset();
    porFuncionario.retry.mockReset();
});

describe("MetricasFiltroFechas", () => {
    it("aplica el rango elegido", () => {
        const onApply = vi.fn();
        render(<MetricasFiltroFechas filtro={{}} onApply={onApply} />);
        const aplicar = screen.getByRole("button", { name: "Aplicar" });
        expect(aplicar).toBeDisabled();
        expect(screen.getByRole("button", { name: "Limpiar" })).toBeDisabled();

        fireEvent.change(screen.getByLabelText("Creadas desde"), { target: { value: "2026-01-01" } });
        fireEvent.click(aplicar);
        expect(onApply).toHaveBeenCalledWith({ fecha_desde: "2026-01-01" });

        fireEvent.change(screen.getByLabelText("Creadas hasta"), { target: { value: "2026-01-31" } });
        fireEvent.click(aplicar);
        expect(onApply).toHaveBeenLastCalledWith({ fecha_desde: "2026-01-01", fecha_hasta: "2026-01-31" });
    });

    it("rechaza un rango invertido", () => {
        const onApply = vi.fn();
        render(<MetricasFiltroFechas filtro={{}} onApply={onApply} />);
        fireEvent.change(screen.getByLabelText("Creadas desde"), { target: { value: "2026-02-01" } });
        fireEvent.change(screen.getByLabelText("Creadas hasta"), { target: { value: "2026-01-01" } });

        expect(screen.getByText("La fecha hasta no puede ser anterior a la fecha desde")).toBeInTheDocument();
        fireEvent.submit(screen.getByRole("button", { name: "Aplicar" }).closest("form")!);
        expect(onApply).not.toHaveBeenCalled();
    });

    it("limpia el rango aplicado o solo los campos", () => {
        const onApply = vi.fn();
        const { rerender } = render(
            <MetricasFiltroFechas filtro={{ fecha_hasta: "2026-01-31" }} onApply={onApply} />
        );
        expect(screen.getByLabelText("Creadas hasta")).toHaveValue("2026-01-31");
        fireEvent.click(screen.getByRole("button", { name: "Limpiar" }));
        expect(onApply).toHaveBeenCalledWith({});

        onApply.mockReset();
        rerender(<MetricasFiltroFechas filtro={{}} onApply={onApply} />);
        fireEvent.change(screen.getByLabelText("Creadas desde"), { target: { value: "2026-01-01" } });
        fireEvent.click(screen.getByRole("button", { name: "Limpiar" }));
        expect(onApply).not.toHaveBeenCalled();
        expect(screen.getByLabelText("Creadas desde")).toHaveValue("");
    });
});

describe("MetricasSolicitudes", () => {
    it("muestra la carga", () => {
        render(<MetricasSolicitudes filtro={{}} />);
        expect(screen.getByRole("status")).toHaveTextContent("Cargando métricas...");
    });

    it("muestra el error y permite reintentar", async () => {
        general.status = "error";
        general.error = "Falló";
        const { rerender } = render(<MetricasSolicitudes filtro={{}} />);
        expect(screen.getByRole("alert")).toHaveTextContent("Falló");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(general.retry).toHaveBeenCalled();

        general.error = "";
        rerender(<MetricasSolicitudes filtro={{}} />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron obtener las métricas.");
    });

    it("muestra el total y la cantidad por estado", () => {
        general.status = "success";
        general.metricas = { status: "success", fecha_desde: "2026-01-01", fecha_hasta: null, total: 3, estados };
        render(<MetricasSolicitudes filtro={{ fecha_desde: "2026-01-01" }} />);

        expect(screen.getByText("Solicitudes creadas desde el 01/01/2026")).toBeInTheDocument();
        expect(screen.getByText("solicitudes")).toBeInTheDocument();
        const lista = screen.getByRole("list", { name: "Cantidad de solicitudes por estado" });
        expect(lista.querySelectorAll("li")).toHaveLength(3);
        expect(screen.getByText("66,7%")).toBeInTheDocument();
    });

    it("indica cuando no hay solicitudes, con y sin rango", () => {
        general.status = "success";
        general.metricas = {
            status: "success",
            fecha_desde: null,
            fecha_hasta: null,
            total: 0,
            estados: [{ id_estado: 1, nombre: "Pendiente", cantidad: 0 }],
        };
        const { rerender } = render(<MetricasSolicitudes filtro={{}} />);
        expect(screen.getByText("Todavía no hay solicitudes registradas.")).toBeInTheDocument();
        expect(screen.getByText("0%")).toBeInTheDocument();

        rerender(<MetricasSolicitudes filtro={{ fecha_hasta: "2026-01-01" }} />);
        expect(screen.getByText("No hay solicitudes creadas en el rango seleccionado.")).toBeInTheDocument();

        general.metricas = { ...(general.metricas as object), total: 1, estados: [{ id_estado: 1, nombre: "Pendiente", cantidad: 1 }] };
        rerender(<MetricasSolicitudes filtro={{}} />);
        expect(screen.getByText("solicitud")).toBeInTheDocument();
    });
});

describe("MetricasPorFuncionario", () => {
    it("muestra la carga y el error", async () => {
        const { rerender } = render(<MetricasPorFuncionario filtro={{}} />);
        expect(screen.getByRole("status")).toBeInTheDocument();

        porFuncionario.status = "error";
        rerender(<MetricasPorFuncionario filtro={{}} />);
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar las métricas");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(porFuncionario.retry).toHaveBeenCalled();
    });

    it("indica si no hay funcionarios", () => {
        porFuncionario.status = "success";
        render(<MetricasPorFuncionario filtro={{}} />);
        expect(screen.getByText("No hay funcionarios activos para mostrar.")).toBeInTheDocument();
    });

    it("muestra la tabla por funcionario", () => {
        porFuncionario.status = "success";
        porFuncionario.filas = [
            { id_usuario: 1, nombre: "Ana", activo: true, total: 3, estados },
            { id_usuario: 2, nombre: "Beto", activo: false, total: 0, estados: [] },
        ];
        render(<MetricasPorFuncionario filtro={{}} />);

        const table = screen.getByRole("table", { name: "Solicitudes por funcionario y estado" });
        expect(table).toBeInTheDocument();
        expect(screen.getByText("Inactivo")).toBeInTheDocument();
        const rows = screen.getAllByRole("row");
        // encabezado + 2 filas
        expect(rows).toHaveLength(3);
        expect(rows[2]).toHaveTextContent("Beto");
        expect(screen.getByText(/Todas las solicitudes registradas/)).toBeInTheDocument();
    });
});

describe("Metricas", () => {
    it("aplica el filtro y cambia de vista", async () => {
        render(<Metricas />);
        expect(screen.getByText("Métricas de solicitudes")).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent("Cargando métricas...");

        fireEvent.change(screen.getByLabelText("Creadas desde"), { target: { value: "2026-01-01" } });
        fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
        expect(screen.getByRole("button", { name: "Aplicar" })).toBeDisabled();

        porFuncionario.status = "success";
        await userEvent.click(screen.getByRole("tab", { name: "Por funcionario" }));
        expect(screen.getByText("No hay funcionarios activos para mostrar.")).toBeInTheDocument();
    });
});
