import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    resolve: { tsconfigPaths: true },
    test: {
        environment: "jsdom",
        setupFiles: ["./vitest.setup.ts"],
        include: ["__tests__/**/*.test.{ts,tsx}"],
        restoreMocks: true,
        // Los tests de componentes MUI con interacción son lentos con coverage y en paralelo
        testTimeout: 20000,
        coverage: {
            provider: "v8",
            reporter: ["text", "html", "lcov"],
            // Se mide toda la lógica de la aplicación, también los archivos sin tests
            include: [
                "components/**/*.{ts,tsx}",
                "hooks/**/*.{ts,tsx}",
                "lib/**/*.{ts,tsx}",
                "services/**/*.{ts,tsx}",
            ],
            // Coverage mínimo exigido: si alguna métrica queda por debajo, el comando falla
            thresholds: {
                statements: 80,
                branches: 80,
                functions: 80,
                lines: 80,
            },
        },
    },
});
