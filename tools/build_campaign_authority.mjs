import {build} from "vite";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
const tracking = process.argv[3] === "--relay-target-lock";
await build({root,configFile:false,define:{"import.meta.env.ALPHA_RELAY_TARGET_LOCK_WORKER":JSON.stringify(tracking?"enabled":"disabled")},logLevel:"warn",build:{
 outDir:resolve(process.argv[2]??resolve(root,"artifacts/campaign-authority")),emptyOutDir:false,target:"node22",minify:true,
 lib:{entry:resolve(root,"tools/tactical_campaign_authority_v1.ts"),formats:["cjs"],fileName:()=>tracking?"tactical_campaign_relay_target_lock_v1.cjs":"tactical_campaign_authority_v1.cjs"}
}});
