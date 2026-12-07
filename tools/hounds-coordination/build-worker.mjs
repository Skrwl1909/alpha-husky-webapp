import {build} from "vite";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const root=fileURLToPath(new URL("../../",import.meta.url));
const outDir=resolve(process.argv[2]??resolve(root,"artifacts/squad-ai"));
for(const candidate of [false,true])
 await build({root,configFile:false,logLevel:"warn",define:{HOUNDS_CANDIDATE:JSON.stringify(candidate)},build:{
   outDir,emptyOutDir:false,rollupOptions:{external:["node:fs"]},target:"node22",minify:true,
   lib:{entry:resolve(root,"tools/hounds-coordination/worker.ts"),formats:["cjs"],fileName:()=>candidate?"hounds-coordination.cjs":"hounds-baseline.cjs"}
 }});
