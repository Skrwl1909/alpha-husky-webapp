import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../js/campaign.js", import.meta.url), "utf8");
const anchor = "})(window);";
assert.equal(source.split(anchor).length, 2);
const ctx = {window:{}};
vm.runInNewContext(source.replace(anchor, "window.tests={archiveConfirmedHonors,archiveHonorsGoal,archiveFeedbackHtml,STATE};"+anchor), ctx);
const {archiveConfirmedHonors,archiveHonorsGoal,archiveFeedbackHtml,STATE} = ctx.window.tests;
const live = {status:"live",endsAt:Math.floor(Date.now()/1000)+3600,playerFaction:"rb"};
assert.match(archiveHonorsGoal(live), /30 confirmed personal breaches/);
assert.match(archiveHonorsGoal({status:"live",playerFaction:"rb"}), /On your first server-confirmed/);
for (const row of [null,{}, {...live,status:"closed"}, {...live,endsAt:1}, {...live,playerFaction:"UNBOUND"}]) {
  assert.equal(archiveHonorsGoal(row), "");
}
const first = {ok:true,breached:true,badgeText:"Archive Cracker badge unlocked.",titleText:"Signal Breaker title unlocked."};
const firstHtml = archiveConfirmedHonors(first).join(" ");
assert.match(firstHtml, /Signal Breaker title and NODE tag unlocked/);
assert.match(firstHtml, /Badge Wall/);
assert.match(archiveConfirmedHonors({...first,frameUnlocked:"archive_cracker_frame"}).join(" "), /Profile Frames/);
for (const row of [null,{...first,ok:false},{...first,breached:false},{ok:true,breached:true,rewardsAlreadyClaimed:true},{ok:true,breached:true,badgeText:first.badgeText,frameUnlocked:"other"}]) {
  assert.equal(archiveConfirmedHonors(row).length,0);
}
STATE.archiveFeedback={mode:"attempt_result",text:"score",hits:4,missed:0,sequence:[],honors:archiveConfirmedHonors(first)};
assert.match(archiveFeedbackHtml(), /Signal Breaker title and NODE tag unlocked/);
STATE.archiveFeedback={...STATE.archiveFeedback,honors:[]};
assert.doesNotMatch(archiveFeedbackHtml(), /unlocked/);
console.log("ARCHIVE_HONORS_PASS live goal, closed/expired/unknown, exact first breach, frame, duplicate/negative, existing result card");
