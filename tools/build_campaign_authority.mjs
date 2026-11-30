import {build} from "vite";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
await build({root,configFile:false,logLevel:"warn",build:{
 outDir:resolve(process.argv[2]??resolve(root,"artifacts/campaign-authority")),emptyOutDir:false,target:"node22",minify:true,
 lib:{entry:resolve(root,"tools/tactical_campaign_authority_v1.ts"),formats:["cjs"],fileName:()=>"tactical_campaign_authority_v1.cjs"}
}});
