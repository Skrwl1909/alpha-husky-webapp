/** Build the production-only runner from the same pinned TS sources as Tactical Ops. */
import {build} from "vite";
import {createHash} from "node:crypto";
import {mkdir,readFile} from "node:fs/promises";
import {resolve} from "node:path";
const out=resolve(process.argv[2]??"/tmp/tactical-arena-worker");
await mkdir(out,{recursive:true});
await build({configFile:false,build:{ssr:"tools/tactical-arena-production/worker.ts",outDir:out,emptyOutDir:false,minify:false,rollupOptions:{output:{format:"cjs",entryFileNames:"tactical_arena_v1.cjs",codeSplitting:false}}}});
const f=resolve(out,"tactical_arena_v1.cjs");
console.log(createHash("sha256").update(await readFile(f)).digest("hex")+"  "+f);
