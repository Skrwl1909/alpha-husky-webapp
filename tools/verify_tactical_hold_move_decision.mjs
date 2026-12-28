import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createServer} from "vite";
const evidence=JSON.parse(readFileSync(process.argv[2]));
const {checkpoint,leave,stay}=evidence.branch;
const srv=await createServer({root:process.cwd(),configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
const {holdProgressMoveWarnings}=await srv.ssrLoadModule("/tactical-ops-src/ui/holdMoveDecision.ts");
const {selectAcceptedBattleRules}=await srv.ssrLoadModule("/tactical-ops-src/combat/types.ts");
const {reachableCells,tryMove}=await srv.ssrLoadModule("/tactical-ops-src/combat/index.ts");
const {cellKey}=await srv.ssrLoadModule("/tactical-ops-src/combat/movement.ts");
selectAcceptedBattleRules(checkpoint.rulesContract??JSON.parse(readFileSync(process.argv[3])).rulesContract);
const battle=checkpoint.battle, actor=battle.units.find(u=>u.id===battle.activeId), legal=reachableCells(actor,battle.units), initial=JSON.stringify(battle);
const warnings=holdProgressMoveWarnings(battle,legal);
assert.equal(warnings.get(cellKey(leave.cell.c,leave.cell.r)),1);
assert.equal(warnings.has(cellKey(stay.cell.c,stay.cell.r)),false);
for (const cell of legal) {
 const next=tryMove(battle,cell.c,cell.r);
 const expected=next.ok?Math.max(0,battle.objective.progress-next.state.objective.progress):0;
 assert.equal(warnings.get(cellKey(cell.c,cell.r))??0,expected);
}
assert.equal(JSON.stringify(battle),initial);
const clone=()=>structuredClone(battle);
for (const mutate of [
 b=>b.objective.progress=0,b=>b.objective.terminal=undefined,b=>b.objective.type="SURVIVE",
 b=>b.objective.relayRoute=[{c:0,r:0}],b=>b.objective.relayPressure={},
 b=>b.mode="targeting",b=>b.outcome="victory",b=>b.activeId="missing",
 b=>b.units.find(u=>u.id===actor.id).hasMoved=true,
 b=>b.units.find(u=>u.id===actor.id).hasActed=true,
 b=>b.units.find(u=>u.id===actor.id).defeated=true,
 b=>{const other=b.units.find(u=>u.team==="ally"&&u.id!==actor.id);other.c=b.objective.terminal.c;other.r=b.objective.terminal.r;},
 b=>{const enemy=b.units.find(u=>u.team==="enemy");enemy.c=b.objective.terminal.c;enemy.r=b.objective.terminal.r;},
]) {const b=clone();mutate(b);assert.equal(holdProgressMoveWarnings(b,legal).size,0);}
assert.equal(holdProgressMoveWarnings(battle,[]).size,0);
assert.equal(holdProgressMoveWarnings(battle,[{c:900,r:900}]).size,0);
console.log("HOLD move decision checks PASS (exact worker checkpoint, "+legal.length+" legal moves, 15 exclusions, no mutation).");
}finally{await srv.close()}
