import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const root = process.cwd();
const tempDir = resolve(root, "dist/.build");
const modelSource = resolve(root, "models/neuralchess_phase3b.onnx");
const modelManifestSource = resolve(root, "models/manifest.json");
const ortDist = resolve(root, "node_modules/onnxruntime-web/dist");
const wasmAssets = readdirSync(ortDist).filter((name) =>
  name.startsWith("ort-wasm") && (name.endsWith(".wasm") || name.endsWith(".mjs"))
);
const targets = process.argv[2] === "all" ? ["chrome", "firefox"] : [process.argv[2]];

if (targets.some((target) => !["chrome", "firefox"].includes(target))) {
  throw new Error("Usage: node scripts/build.mjs <chrome|firefox|all>");
}
if (!wasmAssets.some((name) => name.endsWith(".wasm"))) {
  throw new Error("ONNX Runtime WebAssembly assets were not found in node_modules.");
}

rmSync(resolve(root, "dist"), { recursive: true, force: true });
await build({ configFile: resolve(root, "apps/extension/vite.config.mjs") });

const common = {
  manifest_version: 3,
  name: "NeuralChess",
  version: "0.5.0",
  description: "A neural-only chess AI browser extension.",
  permissions: ["storage"],
  action: { default_popup: "popup.html" },
  options_page: "options.html",
  content_security_policy: {
    extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"
  }
};

for (const target of targets) {
  const outputDir = resolve(root, "dist", target);
  const modelDir = resolve(outputDir, "models");
  const assetsDir = resolve(outputDir, "assets");
  mkdirSync(outputDir, { recursive: true });
  mkdirSync(modelDir, { recursive: true });
  mkdirSync(assetsDir, { recursive: true });
  cpSync(tempDir, outputDir, { recursive: true });
  cpSync(modelSource, resolve(modelDir, "neuralchess_phase3b.onnx"));
  cpSync(modelManifestSource, resolve(modelDir, "manifest.json"));
  for (const asset of wasmAssets) {
    cpSync(resolve(ortDist, asset), resolve(assetsDir, asset));
  }

  const manifest = target === "chrome"
    ? {
        ...common,
        background: { service_worker: "background.js" },
        minimum_chrome_version: "110"
      }
    : {
        ...common,
        background: { scripts: ["background.js"] },
        browser_specific_settings: {
          gecko: {
            id: "neuralchess@onlyvel.local",
            strict_min_version: "128.0"
          }
        }
      };

  writeFileSync(
    resolve(outputDir, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n"
  );
  console.log(`Built ${target} extension: dist/${target} (copied ${wasmAssets.length} ONNX Runtime assets)`);
}

rmSync(tempDir, { recursive: true, force: true });
