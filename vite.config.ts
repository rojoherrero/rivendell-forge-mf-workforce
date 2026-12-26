import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { federation } from "@module-federation/vite";
import { mfeCssLayersPlugin } from "./src/contracts/mfe-css-layers";

export default defineConfig(({ command, mode }) => {
  const isTest = mode === "test";
  const isStandalone = command === "serve" && mode === "standalone";
  const useLocalShellStubs = isTest || isStandalone;

  const shellStubPath = isTest
    ? new URL("./src/test/shellMocks.tsx", import.meta.url).pathname
    : new URL("./src/dev/shellStubs.tsx", import.meta.url).pathname;

  return {
    base: command === "build" ? "/mf/workforce/" : "/",
    plugins: [
      react(),
      tailwindcss(),
      mfeCssLayersPlugin(),
      ...(!useLocalShellStubs
        ? [
            federation({
              name: "mf_workforce",
              filename: "remoteEntry.js",
              dts: false,
              manifest: false,
              bundleAllCSS: true,
              exposes: {
                "./SmithsPage": "./src/pages/SmithsPage.tsx",
                "./WorkbenchPage": "./src/pages/WorkbenchPage.tsx",
                "./IdentitiesPage": "./src/pages/IdentitiesPage.tsx",
              },
              remotes: {
                forge_shell: {
                  type: "module",
                  name: "forge_shell",
                  entry: "/remoteEntry.js",
                },
              },
              shared: {
                react: { singleton: true },
                "react-dom": { singleton: true },
                "react-router-dom": { singleton: true },
                "@tanstack/react-query": { singleton: true },
              },
            }),
          ]
        : []),
    ],
    resolve: useLocalShellStubs
      ? {
          alias: {
            "forge_shell/auth": shellStubPath,
            "forge_shell/toast": shellStubPath,
            "forge_shell/api": shellStubPath,
            "forge_shell/ui": shellStubPath,
          },
        }
      : undefined,
    build: {
      target: "esnext",
    },
    server: {
      proxy: {
        "/v1": {
          target: "http://localhost:8080",
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/test/setup.ts",
      css: false,
      coverage: {
        provider: "v8",
        reporter: ["text", "html", "lcov"],
        reportsDirectory: "./coverage",
        include: ["src/**/*.{ts,tsx}"],
        exclude: [
          "src/api/gen/**",
          "src/contracts/**",
          "src/dev/**",
          "**/*.d.ts",
          "src/test/**",
          "**/*.test.{ts,tsx}",
        ],
      },
    },
  };
});
