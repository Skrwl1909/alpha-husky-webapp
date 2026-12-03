import {build} from "vite";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
await build({root,configFile:false,logLevel:"warn",build:{
 outDir:resolve(process.argv[2]??resolve(root,"artifacts/campaign-c11-dead-air")),emptyOutDir:false,target:"node22",minify:true,rolldownOptions:{external:["node:fs"]},
 lib:{entry:resolve(root,"tools/campaign_c11_dead_air_worker.ts"),formats:["cjs"],fileName:()=>"tactical_campaign_c11_dead_air_v1.cjs"}
}});
