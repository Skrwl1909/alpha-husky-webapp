import {build} from "vite";
import {resolve} from "node:path";
import {readFile,writeFile,mkdir,copyFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";

const outDir=resolve(process.argv[2]??"artifacts/gameplay-evo");
await mkdir(outDir,{recursive:true});
const tmpName="tactical_gameplay_evo_v5.cjs";
await build({
  configFile:false,logLevel:"warn",
  build:{outDir,emptyOutDir:false,target:"node22",minify:true,
    lib:{entry:resolve("tools/gameplay-evo/worker.ts"),formats:["cjs"],fileName:()=>tmpName}},
});
const bytes=await readFile(resolve(outDir,tmpName));
const sha256=createHash("sha256").update(bytes).digest("hex");
const addressed=`tactical_gameplay_evo_v5_${sha256}.cjs`;
await writeFile(resolve(outDir,addressed),bytes);
await copyFile(resolve(outDir,addressed),resolve(outDir,tmpName));
const manifest={
  sourceCommit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  file:addressed,
  alias:tmpName,
  sha256,
  bytes:bytes.length,
  coreGameplayVersion:5,
  rulesetVersion:"tactical-intent-vnext.0",
  missions:["field-relay-intercept","field-relay-hold"],
  status:"LOCAL_CANDIDATE_ONLY",
};
await writeFile(resolve(outDir,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");
await writeFile(resolve(outDir,addressed+".sha256"),sha256+"  "+addressed+"\n");
console.log(JSON.stringify(manifest));
