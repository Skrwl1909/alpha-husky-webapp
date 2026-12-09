/** Guided playback, then hand control to the existing #384 runner without writing a save. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const [input, core, mission, role, strategy, decision, replayCount="0"] = process.argv.slice(2);
assert(input && core && mission && role && strategy && decision && /^\d+$/.test(replayCount),
  "Usage: node play.mjs <matrix.json> <worker-dir> <mission> <role> <strategy> <decision> [replay-count]");
const fixture = JSON.parse(readFileSync(input)).find(t=>t.mission===mission && t.role===role && t.policy===strategy && t.use===decision);
assert(fixture,"Scenario not found; run compare.mjs first.");
assert(Number(replayCount)<=fixture.actions.length,"Replay count exceeds the real recorded tape");
const lines=fixture.actions.slice(0,Number(replayCount)).map(({cmd})=>{
  if(cmd.type==="move")return `move ${cmd.c} ${cmd.r}`;
  if(cmd.type==="skill")return `skill ${cmd.skillId}${cmd.targetId?" "+cmd.targetId:""}`;
  return cmd.type;
});
const child=spawn(process.execPath,[fileURLToPath(new URL("../tactical-build-diversity/play.mjs",import.meta.url)),
  input,core,mission,"guard",role,strategy,decision],{stdio:["pipe","inherit","inherit"]});
child.stdin.on("error",error=>{if(error.code!=="EPIPE")throw error;});
for(const line of lines)child.stdin.write(line+"\n");
process.stdin.pipe(child.stdin);
const status=await new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",resolve)});
process.stdin.unpipe(child.stdin);
process.stdin.pause();
process.exitCode=status??1;
