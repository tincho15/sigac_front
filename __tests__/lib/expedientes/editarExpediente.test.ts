import { describe, expect, it } from "vitest";
import { buildCambiosExpediente, toExpedienteForm } from "@/lib/expedientes/editarExpediente";
import { makeExpedienteListItem } from "../../helpers/fixtures";

describe("buildCambiosExpediente", () => {
    const original = makeExpedienteListItem({ ficha: null });
    const form = toExpedienteForm(original);

    it("no devuelve nada si no hubo cambios, sin contar los espacios", () => {
        expect(buildCambiosExpediente(original, form)).toEqual({});
        expect(
            buildCambiosExpediente(original, { ...form, iue: " 2-12345 / 2024 ", ficha: "  " })
        ).toEqual({});
    });

    it("devuelve solo lo que cambió y null en lo que se vació", () => {
        expect(
            buildCambiosExpediente(original, { ...form, iue: "", ficha: " F-9 ", id_juzgado: "5" })
        ).toEqual({ iue: null, ficha: "F-9", id_juzgado: 5 });
    });

    it("no envía el juzgado si se quitó", () => {
        expect(buildCambiosExpediente(original, { ...form, id_juzgado: "" })).toEqual({});
    });
});
