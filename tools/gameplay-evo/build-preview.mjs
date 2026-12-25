import { build } from "vite";
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(".");
const outDir = resolve("ab-preview");
await build({
  configFile: false,
  root: resolve("ab-preview"),
  base: "./",
  logLevel: "warn",
  build: {
    outDir: resolve("ab-preview/dist"),
    emptyOutDir: true,
    sourcemap: false,
    target: "es2020",
  },
});
const dist = resolve("ab-preview/dist");
mkdirSync(resolve(dist, "images/tactical_ops"), { recursive: true });
cpSync(resolve("images/tactical_ops"), resolve(dist, "images/tactical_ops"), { recursive: true });
if (existsSync(resolve("vendor/gsap/3.15.1"))) {
  mkdirSync(resolve(dist, "vendor/gsap"), { recursive: true });
  cpSync(resolve("vendor/gsap/3.15.1"), resolve(dist, "vendor/gsap/3.15.1"), { recursive: true });
}
mkdirSync(resolve(dist, "js"), { recursive: true });
cpSync(resolve("js/ah_gsap_loader_v1.js"), resolve(dist, "js/ah_gsap_loader_v1.js"));
console.log("ab-preview dist ready", dist);
