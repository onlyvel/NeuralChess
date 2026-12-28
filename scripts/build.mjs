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
const targets = ["firefox"];

if (process.argv[2] && !["firefox", "all"].includes(process.argv[2])) {
  throw new Error("NeuralChess currently builds Firefox only.");
}
if (!wasmAssets.some((name) => name.endsWith(".wasm"))) {
  throw new Error("ONNX Runtime WebAssembly assets were not found in node_modules.");
}

rmSync(resolve(root, "dist"), { recursive: true, force: true });
await build({ configFile: resolve(root, "apps/extension/vite.config.mjs") });

const common = {
  manifest_version: 3,
  name: "NeuralChess",
  version: "0.5.3",
  description: "A neural-only chess AI browser extension with a Chess.com analysis overlay.",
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

  // Content scripts must be classic scripts, not ES modules.
  await build({
    configFile: false,
    root,
    publicDir: false,
    build: {
      outDir: outputDir,
      emptyOutDir: false,
      minify: true,
      lib: {
        entry: resolve(root, "apps/extension/src/chesscom-content.ts"),
        name: "NeuralChessChessCom",
        formats: ["iife"],
        fileName: () => "chesscom-content.js"
      },
      rollupOptions: {
        output: { inlineDynamicImports: true }
      }
    }
  });

  const manifest = {
    ...common,
    background: { scripts: ["background.js"] },
    content_scripts: [{
      matches: ["https://www.chess.com/analysis*", "https://chess.com/analysis*"],
      js: ["chesscom-content.js"],
      run_at: "document_idle",
      all_frames: false
    }],
    web_accessible_resources: [{
      resources: ["inference-worker.js", "models/*", "assets/*"],
      matches: ["https://www.chess.com/analysis*", "https://chess.com/analysis*"]
    }],
    browser_specific_settings: {
      gecko: {
        id: "neuralchess@onlyvel.local",
        strict_min_version: "142.0",
        data_collection_permissions: { required: ["none"] }
      }
    }
  };

  writeFileSync(
    resolve(outputDir, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n"
  );
  console.log(`Built ${target} extension with Chess.com content integration and ${wasmAssets.length} ONNX Runtime assets.`);
}

rmSync(tempDir, { recursive: true, force: true });