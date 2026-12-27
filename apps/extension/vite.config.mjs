import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const extensionDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(extensionDir, "ui");

export default defineConfig({
  root,
  publicDir: false,
  build: {
    outDir: resolve(extensionDir, "../../dist/.build"),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        popup: resolve(root, "popup.html"),
        board: resolve(root, "board.html"),
        options: resolve(root, "options.html"),
        background: resolve(extensionDir, "src/background.ts"),
        "inference-worker": resolve(extensionDir, "../../runtime/src/inference.worker.ts")
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]"
      }
    }
  }
});
