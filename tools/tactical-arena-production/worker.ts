import {readFileSync} from "node:fs";
import {runProduction} from "./runtime";

const errors=/^arena_[a-z_]{1,45}$/;
try {
  const input=readFileSync(0);
  if(input.byteLength>256*1024)throw Error("arena_input_too_large");
  const result=runProduction(JSON.parse(input.toString("utf8")));
  process.stdout.write(JSON.stringify({ok:true,...result})+"\n");
} catch(e) {
  const message=e instanceof Error&&errors.test(e.message)?e.message:"arena_invalid_worker_request";
  process.stdout.write(JSON.stringify({ok:false,error:message})+"\n");
}
