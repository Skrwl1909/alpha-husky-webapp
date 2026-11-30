import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseGuideResponse,guideResults,destinationFor,sourceStatus,offerStatus } from "../js/reward_guide_v1.js";
const fixture=JSON.parse(readFileSync(new URL("./fixtures/reward_catalog_v1.json",import.meta.url),"utf8"));
const envelope=(catalog=fixture,mode=true,rewards=true)=>({ok:true,catalog,availability:{lastHowlMode:mode,lastHowlRewards:rewards}});

test("strict P3A DTO plus runtime flag envelope, rejected invalid response",()=>{
  assert.ok(parseGuideResponse(envelope()));
  assert.equal(parseGuideResponse(fixture),null);
  assert.equal(parseGuideResponse(envelope(fixture,true,"true")),null);
  const bad=structuredClone(fixture);bad.offers[0].grants[0].rewardId="invented";
  assert.equal(parseGuideResponse(envelope(bad)),null);
});
test("search is bidirectional and unknown ownership never means not owned",()=>{
  const model=parseGuideResponse(envelope());
  const last=guideResults(model,{view:"sources",query:"last howl"});
  assert.ok(last.some(x=>x.id==="tactical:last-howl"));
  const bones=guideResults(model,{query:"last howl"});
  assert.ok(bones.some(x=>x.id==="currency:bones"));
  assert.ok(guideResults(model,{view:"sources",query:"bones"}).some(x=>x.id==="tactical:last-howl"));
  for(const r of guideResults(model,{owned:"unknown"}))assert.equal(r.owned,null);
  for(const r of guideResults(model,{owned:"not-owned"}))assert.equal(r.owned,false);
  assert.equal(guideResults(model,{query:"no matching name or source"}).length,0);
});
test("only existing navigation destinations; disabled Last Howl never advertised as live",()=>{
  const m=parseGuideResponse(envelope());
  assert.equal(destinationFor(m,m.source("tactical:last-howl")),"war-table");
  assert.equal(destinationFor(m,m.source("quest:fresh_awakening")),"quests");
  assert.equal(destinationFor(m,m.source("tactical:signal-trials")),null);
  assert.equal(destinationFor(m,m.source("world:active-pursuit")),null);
  const disabled=parseGuideResponse(envelope(fixture,true,false));
  assert.equal(sourceStatus(disabled,disabled.source("tactical:last-howl")),"Rewards disabled");
  assert.equal(destinationFor(disabled,disabled.source("tactical:last-howl")),null);
  assert.equal(offerStatus(disabled,disabled.offersForSource("tactical:last-howl")[0]),"Rewards disabled");
});
