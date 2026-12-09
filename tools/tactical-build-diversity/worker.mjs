import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const workers={
  core:["tactical_core_gameplay_v1.cjs","f028197650a7a4c5422c7c18719ba6f5efffb8cbdf6dec4fde276a8b69c6fc5e"],
  recover:["tactical_power_operation_1ddf290be84ff111b5550ed7b73dd31441b3bc30868107c1a545abf3905199c4.cjs","1ddf290be84ff111b5550ed7b73dd31441b3bc30868107c1a545abf3905199c4"],
};
export function workerFrom(directory, mission, atlasDirectory=process.env.ATLAS_WORKER_DIR??directory) {
  const [name,sha]=workers[mission==="field-relay-recovery"?"recover":"core"];
  const file=resolve(mission==="field-relay-recovery"?atlasDirectory:directory,name);
  assert.equal(createHash("sha256").update(readFileSync(file)).digest("hex"),sha,"Mismatched signed QA worker: "+name);
  return {sha, invoke(encounter,snapshot,command) {
    const result=spawnSync(process.execPath,[file],{
      input:JSON.stringify({encounter,snapshot,command}),encoding:"utf8",maxBuffer:5<<20,
    });
    assert.equal(result.status,0,result.stderr);
    return JSON.parse(result.stdout);
  }};
}
export function freeze({battle,cycle,statusSequence,projectionId}) {
  return {battle,cycle,statusSequence,...(projectionId?{projectionId}:{})};
}
