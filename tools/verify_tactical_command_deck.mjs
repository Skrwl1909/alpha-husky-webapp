import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("tactical-ops-src/ui/App.tsx", "utf8");
const css = readFileSync("tactical-ops-src/tactical.css", "utf8");
const version = readFileSync("tactical-ops-src/version.ts", "utf8");
const boot = readFileSync("js/boot_loaders.js", "utf8");
const war = app.match(/^function WarTable\([^\n]*\) \{\n([\s\S]*?)^function Brief\(\) \{/m)?.[1];
assert(war, "Locate the actual War Table component independently of its props.");
const brief = app.split("function Brief() {")[1]?.split("function Sector() {")[0] || "";
for (const id of ["command","missions","squad","archive"]) {
  assert(war.includes('deckTab === "'+id+'"'), "War Table tab "+id);
}
for (const id of ["mission","squad","loadout","intel"]) {
  assert(brief.includes('briefTab === "'+id+'"'), "Mission Brief tab "+id);
}
for (const feature of ["<SkillbookPanel onClose=", "<PackMasteryPanel />", "openOperationBrief", "BATTLEFIELD_LAB_KEY"]) {
  assert(war.includes(feature), "War Table functionality "+feature);
}
for (const feature of ["onClick={deploy}", "onClick={backToHub}", "selectKodaSidegrade", "selectShadowSidegrade", "selectedApproach", "selectedDirectiveTier", "readyCounters"]) {
  assert(brief.includes(feature), "Brief functionality "+feature);
}
assert.match(brief, /const acceptedBuild = selectedTrialLevel !== null \? trialRun : savedRun;/, "Use the correct accepted run for the selected mission");
assert.match(brief, /const briefMastery = resuming \? acceptedBuild\?\.packMastery \?\? \{\} : packMastery;/, "Resumes use accepted mastery and fresh runs use the account preview");
assert.match(brief, /<PackMasteryPanel snapshot=\{resuming \? briefMastery \?\? \{\} : undefined\}/, "The Mastery panel receives the same accepted snapshot");
assert.equal((brief.match(/t-deploy-actions-v29/g) || []).length,1,"All tabs use the same deploy controls");
assert.match(brief, /\{deployActions\}\s*\{purpose \? <details/, "Mission keeps deploy ahead of optional details");
assert(brief.indexOf('{briefTab !== "mission" ? deployActions : null}') > brief.indexOf('briefTab === "intel"'), "All other panes retain deploy controls");
assert(brief.includes('briefTab === "squad"') && brief.indexOf("<PackMasteryPanel snapshot=")>brief.indexOf('briefTab === "squad"'), "Mastery accessible on Squad tab");
for (const asset of ["command_room.webp", "mission_hologram.webp", "frames/03_frame_content_panel.png", "frames/05_bar_nav_segmented.png", "frames/06_button_primary.png", "frames/07_button_secondary.png"]) {
  assert(css.includes(asset), "Referenced uploaded asset "+asset);
}
assert(css.includes(".t-command-nav") && css.includes("position: sticky") && css.includes("prefers-reduced-motion"), "Navigation CSS and accessibility");
const cacheKey = version.match(/CACHE_KEY.*?"([^"]+)"/)?.[1];
assert(cacheKey && boot.includes('global.WEBAPP_VER = "'+cacheKey+'";'), "Canonical runtime version");
console.log("PASS Command Deck source invariants: War Table and Brief tabs, saved actions, sticky navigation and deploy, version");

const skillbook = readFileSync("tactical-ops-src/ui/Skillbook.tsx", "utf8");
const mastery = readFileSync("tactical-ops-src/ui/PackMastery.tsx", "utf8");
assert(war.includes('squadView === "skillbook"') && war.includes('squadView === "mastery"'), "Exclusive Squad views");
assert(war.includes('setDeckTab("missions")'), "Front summary goes to Missions");
assert(!war.includes('t-wt-front-row'), "Command no longer duplicates full Front list");
const atlas = readFileSync("tactical-ops-src/ui/signalAtlas/SignalAtlas.tsx", "utf8");
assert(skillbook.includes('<SignalAtlas onClose={onClose} onOpenMastery={onOpenMastery}') && atlas.includes('UNIT_DEFS[id].portrait'), "Official Skillbook roster includes authored character portraits");
assert(mastery.includes("t-premium-mastery-roster") && mastery.includes("selectedId"), "Mastery shows one companion at a time");
assert(css.includes("t-premium-front-link") && css.includes("t-premium-squad-switch"), "Compact Command and Squad UI styling");
console.log("PASS Command Deck premium UX: compact command and exclusive squad progression views");

const currentMastery = readFileSync("tactical-ops-src/ui/PackMastery.tsx","utf8");
assert(war.includes("t-op-selector") && war.includes("t-op-selected"),"only selected field op");
assert(brief.includes("t-loadout-unit-picker") && brief.includes("t-codex-reference"),"focused unit loadout");
assert(brief.includes("t-brief-optional-toggle") && brief.includes("showBriefMastery"),"brief mastery opt-in");
assert(currentMastery.includes("pet?.img"),"pet uses server-validated portrait");
assert(css.includes("padding-bottom:calc(115px + env(safe-area-inset-bottom"),"content cleared from deploy dock");
console.log("PASS Command Deck completion UX invariants");

const mobileDock = css.split("/* Mobile Mission Brief: action buttons follow content")[1] || "";
assert(mobileDock.includes("@media (max-width: 768px)"), "Mobile-only dock override");
assert(mobileDock.includes(".t-deploy-actions.t-deploy-actions-v29.t-command-action-dock"), "Specific Mission Brief dock target");
assert(mobileDock.includes("position: static !important"), "Override legacy important sticky position");
assert(mobileDock.includes("padding-bottom: max(20px, env(safe-area-inset-bottom, 0px))"), "Mobile safe-area margin");
assert(brief.includes("onClick={deploy}") && brief.includes("onClick={backToHub}"), "Deployment callbacks untouched");
console.log("PASS Mobile Mission Brief action dock in document flow");
