import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Imports only point inward: app > features/server > contracts > domain. `shared` may use contracts and domain. */
const keepOut = (files, folders, why) => ({
  files,
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: folders.flatMap((f) => [`@/${f}/**`, `**/../${f}/**`, `../${f}/**`]), message: why }] },
    ],
  },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  keepOut(
    ["src/domain/**"],
    ["app", "features", "server", "contracts", "shared"],
    "The domain is plain logic. It cannot depend on anything else.",
  ),
  keepOut(["src/contracts/**"], ["app", "features", "server", "shared"], "Contracts may only use the domain."),
  keepOut(["src/shared/**"], ["app", "features", "server"], "Shared code cannot know about features or the server."),
  keepOut(["src/server/**"], ["app", "features"], "The server cannot depend on the screens."),
  keepOut(["src/features/**"], ["app", "server"], "Screens talk to the server through shared/lib/api."),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/maplibre/**",
    ".localdb/**",
  ]),
]);

export default eslintConfig;
