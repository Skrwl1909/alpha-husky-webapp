/** Independent reproducible IIFE, pulled only for The Courier. */
import {build} from "vite";
import {readFileSync,writeFileSync} from "node:fs";
const notice=["docs/third-party/three.MIT.txt","docs/third-party/cinderbanner.MIT.txt"]
 .map(p=>readFileSync(p,"utf8").trim()).join("\n\n");
await build({
 configFile:false,
 build:{outDir:"js",emptyOutDir:false,minify:true,target:"es2020",sourcemap:false,
 lib:{entry:"tactical-ops-src/spatial/entry.js",name:"CourierSpatialBundle",formats:["iife"],fileName:()=>"courier_spatial_v1.js"},
 rollupOptions:{output:{banner:"/*!\n"+notice+"\n*/"}}},
 logLevel:"warn",
});
// Normalize only trailing whitespace in the generated shader literals.
const bundle="js/courier_spatial_v1.js";
writeFileSync(bundle,readFileSync(bundle,"utf8").replace(/[ \t]+$/gm,""));
