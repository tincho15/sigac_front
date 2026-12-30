import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EditarExpedienteDialog from "@/components/expedientes/EditarExpedienteDialog";
import { UPDATE_ERROR } from "@/services/expedientes/expedienteService";
import { mockFetch, mockResponse } from "../../helpers/fetch";
import { makeExpedienteListItem } from "../../helpers/fixtures";
import { elegirJuzgado, resetJuzgados } from "../../helpers/juzgados";

vi.mock("@/hooks/useJuzgados", () => import("../../helpers/juzgados"));

const logout = vi.hoisted(() => vi.fn());
vi.mock("@/components/auth/AuthContext", () => ({ useAuth: () => ({ logout }) }));

beforeEach(() => {
    resetJuzgados();
    logout.mockReset();
});

function renderDialog() {
    const onClose = vi.fn();
    const onSaved = vi.fn();
    render(
        <EditarExpedienteDialog
            expediente={makeExpedienteListItem()}
            onClose={onClose}
            onSaved={onSaved}
        />
    );
    return { onClose, onSaved, user: userEvent.setup() };
}

const guardar = () => screen.getByRole("button", { name: "Guardar cambios" });

describe("EditarExpedienteDialog", () => {
    it("muestra los datos actuales y no deja guardar sin cambios", async () => {
        const { onClose, user } = renderDialog();
        expect(screen.getByLabelText("IUE")).toHaveValue("2-12345/2024");
        expect(screen.getByLabelText("Nro. de archivo")).toHaveValue("100/2020");
        expect(screen.getByLabelText("Ficha")).toHaveValue("F-1");
        expect(screen.getByLabelText("Buscar juzgado")).toHaveValue("Juzgado Civil (Nº 1)");
        expect(guardar()).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(onClose).toHaveBeenCalled();
    });

    it("guarda solo lo que cambió", async () => {
        const fetchMock = mockFetch(mockResponse({ id_expediente: 1 }));
        const { onSaved, user } = renderDialog();
        await user.clear(screen.getByLabelText("Ficha"));
        await user.clear(screen.getByLabelText("Buscar juzgado"));
        await elegirJuzgado(user, "penal");
        await user.click(guardar());

        await waitFor(() => expect(onSaved).toHaveBeenCalled());
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("/api/expedientes/1");
        expect(JSON.parse(init.body)).toEqual({ ficha: null, id_juzgado: 6 });
    });

    it("valida el IUE, el juzgado y que quede un identificador", async () => {
        const fetchMock = mockFetch();
        const { user } = renderDialog();
        await user.clear(screen.getByLabelText("Buscar juzgado"));
        await user.type(screen.getByLabelText("IUE"), "x");
        await user.click(guardar());
        expect(screen.getByText(/Formato sede-numero/)).toBeInTheDocument();
        expect(screen.getByText("Por favor, complete este campo")).toBeInTheDocument();

        for (const campo of ["IUE", "Nro. de archivo", "Ficha"]) {
            await user.clear(screen.getByLabelText(campo));
        }
        await user.click(guardar());
        expect(screen.getByRole("alert")).toHaveTextContent("Indique al menos uno de");
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("muestra el error del backend y conserva lo escrito", async () => {
        const mensaje = "No tenés permisos para modificar este expediente";
        mockFetch(mockResponse({ status: "error", message: mensaje }, { status: 403 }));
        const { onSaved, user } = renderDialog();
        await user.type(screen.getByLabelText("Ficha"), "2");
        await user.click(guardar());

        expect(await screen.findByText(mensaje)).toBeInTheDocument();
        expect(screen.getByLabelText("Ficha")).toHaveValue("F-12");
        expect(guardar()).toBeEnabled();
        expect(onSaved).not.toHaveBeenCalled();
    });

    it("muestra un mensaje genérico si falla la conexión", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
        const { user } = renderDialog();
        await user.type(screen.getByLabelText("Ficha"), "2");
        await user.click(guardar());
        expect(await screen.findByText(UPDATE_ERROR)).toBeInTheDocument();
    });

    it("cierra la sesión si venció", async () => {
        mockFetch(mockResponse({}, { status: 401 }));
        const { onSaved, user } = renderDialog();
        await user.type(screen.getByLabelText("Ficha"), "2");
        await user.click(guardar());
        await waitFor(() => expect(logout).toHaveBeenCalled());
        expect(onSaved).not.toHaveBeenCalled();
    });
});
