import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {createServer} from "vite";
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-lh-week",
  resolve:{preserveSymlinks:true,dedupe:["react","react-dom","zustand"]},server:{hmr:false},appType:"custom"});
try {
  const {lastHowlWeekEnds,LastHowlRewards}=await server.ssrLoadModule("/tactical-ops-src/ui/lastHowlRewards.tsx");
  for(const [week, date] of [["2020-W53","2021-01-04"],["2026-W01","2026-01-05"],["2026-W51","2026-12-21"],["2026-W53","2027-01-04"],["2027-W01","2027-01-11"]]){
    assert.equal(lastHowlWeekEnds(week),Date.parse(date+"T00:00:00Z"));
  }
  for(const week of [null,"2025-W00","2025-W53","2026-W54","20-W01","0001-W01"])assert.equal(lastHowlWeekEnds(week),null);
  const amounts={bones:10,scrap:2,rune_dust:0},cap={bones:96,scrap:25,rune_dust:2};
  const runId="fixture",receipt={version:1,runId,week:"2020-W53",status:"CLAIMED",amounts,weeklyEarned:amounts,
    weeklyLimit:cap,milestones:[3],claimedMilestones:[3],nextMilestone:5,nextBestWave:3};
  const view=(value,id=runId)=>renderToStaticMarkup(React.createElement(LastHowlRewards,{value,runId:id,waves:3}));
  const historical=view(receipt);
  for(const phrase of ["Reward week ended 2021-01-04","Historical receipt","AT SETTLEMENT","+10 Bones","WAVES 3"])assert(historical.includes(phrase));
  assert(!view(receipt,"foreign").includes("+10 Bones"));
  assert(!view(null).includes("WEEKLY LIMIT REACHED"));
  console.log("LAST_HOWL_RECEIPT_WEEK_PASS ISO week/year boundary, historical totals, missing/foreign receipt");
}finally{await server.close();}
