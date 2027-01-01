import {request} from "./foundationProgression";
import {defenseAuthorityScope,sameAuthorityScope} from "./squadDefenseAuthority";
import type {CheckpointOrigin} from "../data/defenseChallenge";
export const RANK_ORIGINS=[0,10,20,30,40,50] as const;
export const RANK_VERSION="squad-defense-authority-v1-course6:6:5de0384d52b6eff66572d7b93867768f2942b772dbeb047e00217220fc31584a";
export type RankPeriod="all_time"|"weekly";
type Row={alias:string;wins:number;score:number;stage:number;rank:number};
export type DefenseLeaderboard={status:"HOLD"}|{status:"READY";origin:CheckpointOrigin;period:RankPeriod;week:string|null;rows:Row[];self:Row|null;personalBest:{wins:number;score:number;stage:number}|null};
const obj=(x:any)=>{if(!x||typeof x!=="object"||Array.isArray(x))throw Error("rank_response");return x};
const number=(n:any,min:number,max:number)=>{if(typeof n!=="number"||!Number.isSafeInteger(n)||n<min||n>max)throw Error("rank_response");return n}
function record(raw:any,origin:CheckpointOrigin){
  const r=obj(raw),wins=number(r.wins,1,100000-origin),stage=number(r.stage,origin+1,100000);
  if(stage!==origin+wins)throw Error("rank_response");
  return {wins,stage,score:number(r.score,0,wins*100000)};
}
function row(raw:any,origin:CheckpointOrigin):Row{
  const r=obj(raw);
  if(typeof r.alias!=="string"||!/^Defender-[a-f0-9]{16}$/.test(r.alias))throw Error("rank_response");
  return {alias:r.alias,...record(r,origin),rank:number(r.rank,1,512)};
}
export function parseDefenseLeaderboard(raw:unknown,origin:CheckpointOrigin,period:RankPeriod):DefenseLeaderboard{
  const x=obj(raw);
  if(x.status==="HOLD")return {status:"HOLD"};
  if(x.status!=="READY"||x.mode!=="personal"||x.version!==RANK_VERSION||x.origin!==origin||x.period!==period||!Array.isArray(x.rows)||x.rows.length>50||
     (period==="weekly"?(typeof x.week!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.week)):x.week!==null))throw Error("rank_response");
  const rows=x.rows.map((r:unknown)=>row(r,origin));const aliases=new Set<string>();
  for(let i=0;i<rows.length;i++){
    const r=rows[i],p=i>0?rows[i-1]:null;
    if(aliases.has(r.alias)||(!p&&r.rank!==1)||p&&(r.wins>p.wins||r.wins===p.wins&&r.score>p.score||
       r.rank!==(r.wins===p.wins&&r.score===p.score?p.rank:i+1)))throw Error("rank_response");
    aliases.add(r.alias);
  }
  const self=x.self===null?null:row(x.self,origin),best=x.personalBest===null?null:record(x.personalBest,origin);
  if(!!self!==!!best||self&&best&&!(self.wins===best.wins&&self.score===best.score&&self.stage===best.stage))throw Error("rank_response");
  const contained=self?rows.find((r:Row)=>r.alias===self.alias):null;
  if(contained&&self&&JSON.stringify(contained)!==JSON.stringify(self))throw Error("rank_response");
  if(self&&self.rank<=50&&!contained&&rows.length<50)throw Error("rank_response");
  return {status:"READY",origin,period,week:x.week,rows,self,personalBest:best};
}
export async function loadDefenseLeaderboard(origin:CheckpointOrigin,period:RankPeriod):Promise<DefenseLeaderboard>{
  const scope=defenseAuthorityScope();
  if(!sameAuthorityScope(scope))throw Error("rank_account_unconfirmed");
  const raw=await request("/webapp/tactical-foundation/squad-defense-rankings",{mode:"personal",origin,period});
  if(!sameAuthorityScope(scope))throw Error("rank_account_changed");
  return parseDefenseLeaderboard(raw.leaderboard,origin,period);
}
