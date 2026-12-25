import {build} from "vite";
import {resolve} from "node:path";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const outDir=resolve(process.argv[2]??"artifacts/field-combat-evolution");await mkdir(outDir,{recursive:true});
await build({configFile:false,logLevel:"warn",build:{outDir,emptyOutDir:false,target:"node22",minify:true,lib:{entry:resolve("tools/field-combat-evolution/"+(process.env.ROSTER==="1"?"roster-worker.ts":"worker.ts")),formats:["cjs"],fileName:()=>"relay-hold-depth.cjs"}}});
const bytes=await readFile(resolve(outDir,"relay-hold-depth.cjs"));
await writeFile(resolve(outDir,"manifest.json"),JSON.stringify({sourceCommit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),sha256:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length,status:"LOCAL_CANDIDATE_ONLY"},null,2)+"\n");
