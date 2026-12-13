import { describe, expect, it } from "vitest";
import {
    CHANGE_PASSWORD_PATH,
    ENABLE_TWO_FACTOR_PATH,
    HOME_PATH,
    getLandingPath,
    getRequiredPath,
} from "@/lib/auth/redirects";
import { makeUser } from "../../helpers/fixtures";

describe("getRequiredPath", () => {
    it("exige cambiar la contraseña antes que activar el 2FA", () => {
        const user = makeUser({ debe_cambiar_password: true, debe_activar_2fa: true });
        expect(getRequiredPath(user)).toBe(CHANGE_PASSWORD_PATH);
    });

    it("exige activar el 2FA si la contraseña ya se cambió", () => {
        expect(getRequiredPath(makeUser({ debe_activar_2fa: true }))).toBe(ENABLE_TWO_FACTOR_PATH);
    });

    it("devuelve null si no hay pasos pendientes", () => {
        expect(getRequiredPath(makeUser())).toBeNull();
    });
});

describe("getLandingPath", () => {
    it("lleva al paso obligatorio pendiente", () => {
        expect(getLandingPath(makeUser({ debe_cambiar_password: true }))).toBe(CHANGE_PASSWORD_PATH);
    });

    it("lleva al inicio si no hay pasos pendientes", () => {
        expect(getLandingPath(makeUser())).toBe(HOME_PATH);
    });
});
