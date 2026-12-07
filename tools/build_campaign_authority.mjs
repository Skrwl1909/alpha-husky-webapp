import {build} from "vite";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
const houndsV1=process.argv.includes("--hounds-v1");
await build({root,configFile:false,logLevel:"warn",define:{HOUNDS_ACTIVATION_V1:JSON.stringify(houndsV1)},build:{
 outDir:resolve(process.argv[2]??resolve(root,"artifacts/campaign-authority")),emptyOutDir:false,target:"node22",minify:true,
 lib:{entry:resolve(root,"tools/tactical_campaign_authority_v1.ts"),formats:["cjs"],fileName:()=>houndsV1?"tactical_campaign_hounds_activation_v1.cjs":"tactical_campaign_authority_v1.cjs"}
}});
