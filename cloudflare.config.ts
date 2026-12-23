import {
  bindings,
  defineConfig,
  defineContainer,
  defineWorker,
  exports,
} from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// Secrets (TELEGRAM_*, BRAVE_API_KEY, GITHUB_TOKEN, ...) are set on the
// deployed Worker and persist across deploys; they are typed in src/env.d.ts.
// For local development put them in `.dev.vars` (see `.dev.vars.example`).

// Sandbox image for the selfdev plugin's verification step. The name matches
// the existing Container application that Wrangler created, so deploys keep
// updating the same application.
const sandbox = defineContainer({
  name: "tellboy-sandbox",
  image: { dockerfile: "./Dockerfile" },
  instanceType: "standard-2",
  maxInstances: 1,
  observability: { logs: { enabled: true } },
});

// The Worker without its env. Bindings below reference this definition (not
// just the name "tellboy") so the generated Env types the Durable Object
// namespaces with their classes, as `wrangler types` did.
const tellboy = defineWorker({
  name: "tellboy",
  compatibilityDate: "2026-06-01",
  compatibilityFlags: ["nodejs_compat"],
  entrypoint,
  observability: {
    enabled: true,
    traces: {
      enabled: true,
      headSamplingRate: 1,
    },
  },
  exports: {
    // Both classes were created with Wrangler `new_sqlite_classes`
    // migrations (v1: TellboyAgent, v2: Sandbox).
    TellboyAgent: exports.durableObject({ storage: "sqlite" }),
    Sandbox: exports.durableObject({ storage: "sqlite", container: sandbox }),
  },
});

export default defineConfig({
  worker: {
    ...tellboy,
    env: {
      MODEL_ID: bindings.text("@cf/zai-org/glm-5.3-flash"),
      AI_GATEWAY_ID: bindings.text("default"),
      TELEGRAM_BOT_USERNAME: bindings.text("TellboiBot"),
      GITHUB_REPO: bindings.text("MattieTK/tellboy"),
      AI: bindings.ai({}),
      // Worker-to-Worker RPC binding to the control-plane proxy. The bot
      // calls env.DEPLOYER.deploy()/readLogs() — no HTTP, no secret; the
      // binding is the capability and the deployer's credentials stay in
      // its own isolate.
      DEPLOYER: bindings.worker({
        worker: "tellboy-deployer",
        exportName: "TellboyDeployer",
      }),
      // Kept as named env bindings: the Agents SDK's routeAgentRequest
      // resolves agents by env binding name, and the Sandbox SDK takes
      // env.Sandbox.
      TellboyAgent: bindings.durableObject({
        worker: tellboy,
        exportName: "TellboyAgent",
      }),
      Sandbox: bindings.durableObject({
        worker: tellboy,
        exportName: "Sandbox",
      }),
    },
  },
  containers: [sandbox],
});
