import type {stepCampaign} from "../../tactical-ops-src/combat/campaignAuthority";
import {ATLAS_CATALOG,atlasCost} from "../../tactical-ops-src/data/atlas/rules";
import {validateGrowthSnapshot,type HeroGrowth,type GrowthSnapshot} from "../../tactical-ops-src/data/playerGrowth";
import {parsePackMastery} from "../../tactical-ops-src/data/packMastery";
import profilePairs from "../core-consolidation/profiles.json";
import {TACTICAL_VNEXT_RULESET} from "../../tactical-ops-src/combat/intentContract";
type Mission="broken-signal-breach"|"dead-relay-hold";
type Profile="fresh"|"partial"|"advanced";
type Build="base"|"control"|"reach"|"guard";
const heroes=["alpha","ally-02","ally-03"] as const;
export function setup(missionId:Mission, profile:Profile, build:Build="base", petChoice?:"A"|"B") {
  if(profile==="fresh"&&build!=="base")throw Error("A fresh account has no specializations");
  const patch = (i:number,discipline:HeroGrowth["discipline"], ranks:HeroGrowth["ranks"], nodes:string[]):HeroGrowth=>{
    const ids=nodes.map(n=>`atlas:${discipline}:${n}`);
    if(!ids.every(id=>ATLAS_CATALOG.nodes.some(node=>node.id===id)))throw Error("Unknown Atlas choice");
    return {heroId:heroes[i],discipline,ranks,atlasNodes:ids};
  };
  const all=["passive","mutation","synergy","capstone"];
  const stage=(choice:"A"|"B")=>({progress:profile==="advanced"?8:3,selected:choice});
  const chosen= build==="base" ? [] : profile==="partial"&&build==="control" ? [
    patch(0,"vanguard",{"alpha-strike":1},["passive"]),
    patch(1,"disruptor",{"u02-suppress":1},["mutation"]),
    patch(2,"sentinel",{"u03-tap":1},["mutation"]),
  ] : profile==="partial" ? [
    patch(0,"howlkeeper",{"alpha-howl":1},["mutation"]),
    patch(1,"pursuer",{"u02-shot":1},["passive"]),
    patch(2,"medic",{"u03-mend":1},["passive"]),
  ] : build==="guard" ? [
    patch(0,"vanguard",{"alpha-strike":1},["passive"]),
    patch(1,"pursuer",{"u02-shot":1},["passive"]),
    patch(2,"medic",{"u03-mend":1,"u03-pack":2},all),
  ] : build==="control" ? [
    patch(0,"howlkeeper",{"alpha-howl":1},["passive","mutation"]),
    patch(1,"disruptor",{"u02-suppress":2},all),
    patch(2,"medic",{"u03-mend":1},["passive"]),
  ] : [
    patch(0,"vanguard",{"alpha-strike":1,"alpha-howl":2},all),
    patch(1,"pursuer",{"u02-shot":1},["passive"]),
    patch(2,"sentinel",{"u03-tap":1},["mutation"]),
  ];
  const growth:GrowthSnapshot|null=chosen.length?validateGrowthSnapshot({version:3,revision:1,heroes:chosen}):null;
  const spent=chosen.reduce((sum,hero)=>sum+Object.values(hero.ranks).reduce((a,b)=>a+b,0)+atlasCost(hero),0);
  if(spent!==(build==="base"?0:profile==="partial"?6:12))throw Error("Wrong Atlas budget: "+spent);
  if(petChoice&&(profile!=="advanced"||missionId!=="dead-relay-hold"))throw Error("PET comparison restricted to advanced OP02");
  const pair=petChoice?profilePairs.advancedPet:profilePairs[profile];
  const petId=petChoice?`pet:${profilePairs.advancedPet.v2.pet.id}`:null;
  const packMastery=build==="base"&&!petChoice?undefined:parsePackMastery({"ally-02":stage(build==="control"?"B":"A"),"ally-03":stage(build==="reach"?"B":"A"),...(petId?{[petId]:{progress:8,selected:petChoice}}:{})});
  const run={
    missionId,squadIds:petId?[heroes[0],heroes[1],petId]:[...heroes],playerGrowth:growth,packMastery,
    rulesContract:{missionId,missionRevision:missionId==="dead-relay-hold"?2:1,rulesetVersion:TACTICAL_VNEXT_RULESET},
    campaignContext:missionId==="dead-relay-hold"?{version:1,courierTraceAcquired:true}:undefined,
    combatProfileV3:pair.v3,combatProfileV2:pair.v2
  } as Parameters<typeof stepCampaign>[0];
  return {run,spent};
}
