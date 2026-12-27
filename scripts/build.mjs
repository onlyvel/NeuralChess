import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const root = process.cwd();
const tempDir = resolve(root, "dist/.build");
const modelSource = resolve(root, "models/neuralchess_phase3b.onnx");
const modelManifestSource = resolve(root, "models/manifest.json");
const targets = process.argv[2] === "all" ? ["chrome", "firefox"] : [process.argv[2]];

if (targets.some((target) => !["chrome", "firefox"].includes(target))) {
  throw new Error("Usage: node scripts/build.mjs <chrome|firefox|all>");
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
  options_page: "options.html"
};

for (const target of targets) {
  const outputDir = resolve(root, "dist", target);
  const modelDir = resolve(outputDir, "models");
  mkdirSync(outputDir, { recursive: true });
  mkdirSync(modelDir, { recursive: true });
  cpSync(tempDir, outputDir, { recursive: true });
  cpSync(modelSource, resolve(modelDir, "neuralchess_phase3b.onnx"));
  cpSync(modelManifestSource, resolve(modelDir, "manifest.json"));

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
  console.log(`Built ${target} extension: dist/${target}`);
}

rmSync(tempDir, { recursive: true, force: true });
