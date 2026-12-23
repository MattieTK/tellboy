import { defineConfig } from "cf/config";

// Deploy with `pnpm run deploy` in this directory, or `pnpm deploy:deployer`
// from the repo root.
export default defineConfig({
  worker: {
    name: "tellboy-deployer",
    compatibilityDate: "2026-06-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "src/index.ts",
    // No public URL: reachable only via the tellboy Worker's service binding.
    workersDev: false,
    observability: {
      enabled: true,
    },
  },
});
