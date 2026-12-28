import { afterEach, describe, expect, it, vi } from "vitest";
import { descargarArchivo, nombreDeArchivo } from "@/lib/descargas";

describe("nombreDeArchivo", () => {
    it.each([
        ['attachment; filename="transferencia-4.csv"', "transferencia-4.csv"],
        ["attachment; filename=reporte.csv", "reporte.csv"],
        ['attachment; FILENAME="a b.csv"; size=3', "a b.csv"],
        ["attachment", null],
        [null, null],
    ])("%p → %p", (encabezado, esperado) => {
        expect(nombreDeArchivo(encabezado)).toBe(esperado);
    });
});

describe("descargarArchivo", () => {
    const { createObjectURL, revokeObjectURL } = URL;

    afterEach(() => {
        URL.createObjectURL = createObjectURL;
        URL.revokeObjectURL = revokeObjectURL;
    });

    it("descarga el contenido con el nombre indicado y libera la URL", () => {
        const crear = vi.fn(() => "blob:archivo");
        const liberar = vi.fn();
        URL.createObjectURL = crear;
        URL.revokeObjectURL = liberar;
        const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
            this: HTMLAnchorElement
        ) {
            expect(this.download).toBe("transferencia-4.csv");
            expect(this.getAttribute("href")).toBe("blob:archivo");
            expect(document.body.contains(this)).toBe(true);
        });
        const contenido = new Blob(["IUE"]);

        descargarArchivo({ nombre: "transferencia-4.csv", contenido });

        expect(crear).toHaveBeenCalledWith(contenido);
        expect(click).toHaveBeenCalledTimes(1);
        expect(liberar).toHaveBeenCalledWith("blob:archivo");
        expect(document.querySelector("a[download]")).toBeNull();
    });
});
