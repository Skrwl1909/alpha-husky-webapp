import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {parseRewardCatalog,indexRewardCatalog} from "../js/reward_catalog_v1.js";

const raw=JSON.parse(fs.readFileSync(new URL("./fixtures/reward_catalog_v1.json",import.meta.url),"utf8"));
const clone=()=>structuredClone(raw);
test("backend-generated shared fixture contract",()=>{
  const catalog=parseRewardCatalog(raw);
  assert.deepEqual(catalog,raw);
  assert.notEqual(catalog,raw);
  assert.notEqual(catalog.sources,raw.sources);
  const index=indexRewardCatalog(raw);
  for (const mid of ["broken-signal-breach","broken-signal-recover","dead-relay-courier","dead-relay-hold","dead-relay-guardian"]) {
    const id="tactical:"+mid;
    assert.equal(index.source(id).status,"conditional");
    assert.equal(index.source(id).authority,"verified_tactical");
    const offers=index.offersForSource(id);
    assert.equal(offers.length,1);
    assert.equal(offers[0].id,id+":first-clear");
    assert.equal(offers[0].repeat,"once");
    assert.deepEqual(offers[0].grants,[{rewardId:"progress:atlas_point",amount:1,quantityKind:"fixed"}]);
  }
  assert.equal(index.reward("aura:aura_faint_blue_pulse").status,"preview_only");
  assert.equal(index.reward("currency:bones").quantity,null);
  assert.ok(index.offersForReward("currency:bones").some(o=>o.sourceId==="tactical:last-howl"));
  assert.ok(index.offersForSource("tactical:field-relay-recovery").some(o=>o.id.endsWith(":equipment-roll")&&o.chance===.01));
});
test("unknown or malformed payloads fail closed",()=>{
  for (const x of [null,[],{}, {version:2}, { ...raw,version:2 },{...raw,mode:"grant"}]) assert.equal(parseRewardCatalog(x),null);
  const mutate=[
    d=>d.offers[0].sourceId="not-present",
    d=>d.offers[0].grants[0].rewardId="not-present",
    d=>d.offers.push(d.offers[0]),
    d=>d.sources.push(d.sources[0]),
    d=>d.rewards.push(d.rewards[0]),
    d=>d.offers[0].grants.push(d.offers[0].grants[0]),
    d=>d.rewards[0].owned="true",
    d=>d.rewards[0].quantity=-1,
    d=>d.rewards[0].quantity=Number.MAX_SAFE_INTEGER+1,
    d=>d.offers[0].grants[0].amount=true,
    d=>d.offers[0].progress={current:5,target:3,claimed:false},
    d=>d.offers[0].chance=1.01,
    d=>d.offers[0].status="available",
    d=>{d.offers[0].status="conditional";d.sources.find(s=>s.id===d.offers[0].sourceId).status="blocked"},
    d=>d.offers.find(o=>o.status==="preview_only").status="conditional",
    d=>d.offers.find(o=>o.status==="preview_only").grants[0].quantityKind="unlock",
    d=>d.offers[0].details=JSON.parse('{"__proto__":{"polluted":true}}'),
  ];
  for (const fn of mutate) { const d=clone();fn(d);assert.equal(parseRewardCatalog(d),null); }
});
test("nothing missing is treated as a granted balance or eligible action",()=>{
  const i=indexRewardCatalog(raw);
  assert.equal(i.reward("unknown"),null);
  assert.deepEqual(i.offersForReward("unknown"),[]);
  assert.equal(i.source("unknown"),null);
  assert.equal(i.reward("badge:tops_first_contact").owned,null);
  assert.equal(i.offersForSource("tactical:signal-trials").length,0);
  assert.equal(i.offersForSource("world:active-pursuit").length,0);
  const preview=i.offersForReward("aura:aura_faint_blue_pulse");
  assert.equal(preview[0].status,"preview_only");
  assert.equal(preview[0].grants[0].amount,null);
});
test("exact backend policy is preserved, not recomputed by client",()=>{
  const i=indexRewardCatalog(raw);
  const get=id=>i.catalog.offers.find(o=>o.id===id);
  assert.deepEqual(get("tactical:last-howl:top-runs").details.weeklyLimit,{bones:96,rune_dust:2,scrap:25});
  assert.equal(get("tactical:last-howl:milestone:3").details.bonusOnly,true);
  assert.equal(get("tactical:field-relay-recovery:standalone-supply").grants[0].amount,8);
  assert.equal(get("tactical:field-relay-recovery:linked-supply").grants[0].amount,12);
  assert.equal(get("challenge:bloodmoon-shop:aura:bloodmoon_aura_v1").details.requiredItemId,"bloodmoon_frame_v1");
});
