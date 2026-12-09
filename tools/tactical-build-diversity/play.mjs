/** Manual, offline continuation of the existing tactical QA, never shipped in the Mini App. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createInterface} from "node:readline";
import {workerFrom,freeze} from "./worker.mjs";

const [matrixPath,workerDir,mission,build,petRole,policy,decision]=process.argv.slice(2);
const usage="Usage: node tools/tactical-build-diversity/play.mjs <matrix.json> <existing-QA-worker-dir> <mission> <reach|control|guard> [feral|trickster|mystic] [policy] [decision]";
if(!mission||!build)throw Error(usage);
const trials=JSON.parse(readFileSync(matrixPath));
const trial=trials.find(t=>t.mission===mission && (t.build??"guard")===build && (t.petRole??t.role??undefined)===petRole && (!policy||t.policy===policy) && (!decision||t.use===decision));
assert(trial,usage+"\nGenerate the matching scenario with matrix.mjs first.");
const worker=workerFrom(workerDir,trial.run.missionId);
const rl=createInterface({input:process.stdin,output:process.stdout,terminal:!!process.stdin.isTTY});
let value=worker.invoke(trial.run,null,null);
let prior=null;
try {
  function show() {
    const {battle:b}=value, obj=b.objective;
    const alive=b.units.filter(u=>!u.defeated);
    const active=alive.find(u=>u.id===b.activeId);
    console.log("\n"+mission+" | "+build+(petRole?" · "+petRole:"")+" | round "+b.round+" | "+b.outcome);
    console.log("Objective:",obj?.type??"defeat all",Object.entries(obj??{}).filter(([k])=>k!=="type").map(([k,v])=>k+"="+JSON.stringify(v)).join(" · "));
    console.log(alive.map(u=>[(u.id===b.activeId?">":" "),u.id,"["+u.c+","+u.r+"]","HP "+u.hp,u.statuses.map(s=>s.type).join(",")].join(" ")).join("\n"));
    if(value.cycle.pending.length)console.log("Telegraphs:",value.cycle.pending.map(t=>[t.plan.enemyId,t.plan.kind,t.plan.targetUnitId??JSON.stringify(t.plan.targetTile)].join(" ")).join("; "));
    if(!active||b.outcome!=="ongoing"){console.log("Worker report (no payout, offline):",value.report);return;}
    console.log("Skills:",active.skillIds.join(" | "), "· the actual worker validates range, targets, cooldowns and movement.");
  }
  console.log("Deterministic QA run. No account, persistent save or payout. Commands: move C R / skill ID [TARGET] / recover / skip / undo / restart / quit.");
  show();
  for await (const line of rl) {
    const [verb,a,b,extra]=line.trim().split(/\s+/);
    if(!verb)continue;
    if(verb==="quit")break;
    if(verb==="restart"){value=worker.invoke(trial.run,null,null);prior=null;show();continue;}
    if(verb==="undo"){if(prior){value=prior;prior=null;show();}continue;}
    if(value.battle.outcome!=="ongoing"){console.log("Finished. Use restart or quit.");continue;}
    let cmd;
    if(verb==="move"&&!extra&&/^\d+$/.test(a)&&/^\d+$/.test(b))cmd={type:"move",c:Number(a),r:Number(b)};
    if(verb==="skill"&&a&&!extra)cmd={type:"skill",skillId:a,...(b?{targetId:b}:{})};
    if((verb==="skip"||verb==="recover")&&!a)cmd={type:verb};
    if(!cmd){console.log("Unknown command.");continue;}
    const next=worker.invoke(trial.run,freeze(value),cmd);
    if(!next){console.log("Worker rejected the command; nothing changed.");continue;}
    prior=value;value=next;
    for(const frame of value.frames)for(const e of frame.events.filter(e=>["damage","heal","status","defeat"].includes(e.type)))
      console.log("  "+(frame.skillId??"turn")+": "+e.type+" "+e.unitId+(e.amount===undefined?"":" "+e.amount));
    show();
  }
} finally {rl.close();}
