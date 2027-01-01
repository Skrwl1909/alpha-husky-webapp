import {Check, Shield, Award} from "lucide-react";
import {RewardMaterials,SpoilsHeading,currencyRows} from "./TacticalLootHonors";

/** Presentation-only projection. This is structurally compatible with the
 * existing, separately gated P14 DefenseAuthorityReceipt.
 * Its caller must pass the server-validated matching receipt, never construct
 * one from the local score. There is no settlement or entitlement logic here. */
export type DefenseSpoilsReceipt = {
  result: {status:"VICTORY"|"DEFEAT"} | null;
  firstClear: boolean; chapterCompleted: boolean;
  rewardAmounts: {bones:number; scrap:number};
  rewardsStatus: "CLAIMED" | "NO_REWARD";
  weeklyReward?: boolean; perfectDefense?:boolean; endlessMilestone?:boolean;
  noRewardReason?:"defeat"|"endless_prestige"|"no_reward_contract"|"already_claimed"|"prior_week_closed"|"weekly_stage_claimed"|"weekly_limit_reached";
};

export function DefenseSpoils({receipt,practice=false,demo=false,turnBased=false}:{receipt?:DefenseSpoilsReceipt;practice?:boolean;demo?:boolean;turnBased?:boolean}) {
  if (!receipt) return <div className="dr-no-spoils" aria-label="Account reward status">
      <Shield size={17} aria-hidden="true"/><div><strong>{demo?"Demo defense":practice?"Training defense":"Session defense"}</strong>
      <small>{turnBased?"Practice only · no account rewards.":demo?"Session score only.":"No account rewards or progression."}</small></div>
    </div>;
  const paid=receipt.rewardsStatus==="CLAIMED" && receipt.result?.status==="VICTORY"
    && Number.isSafeInteger(receipt.rewardAmounts.bones) && receipt.rewardAmounts.bones>=0
    && Number.isSafeInteger(receipt.rewardAmounts.scrap) && receipt.rewardAmounts.scrap>=0
    && !!(receipt.rewardAmounts.bones||receipt.rewardAmounts.scrap);
  const completed=receipt.result?.status==="VICTORY";
  const noPayout={defeat:"Defense was not secured.",endless_prestige:"Endless records and milestones only.",no_reward_contract:"No resource reward on this receipt.",already_claimed:"First-clear reward previously claimed.",prior_week_closed:"This reward window has closed.",weekly_stage_claimed:"Stage reward already claimed this week.",weekly_limit_reached:"Weekly repeat reward limit reached."} as const;

  return <section className="dr-confirmed-spoils t-loot-reveal t-spoils-reveal" aria-label="Confirmed personal defense results">
    <SpoilsHeading title={paid?"DEFENSE REWARDS":"DEFENSE RECORD"} note={paid?(receipt.firstClear?"First-clear reward":receipt.weeklyReward?"Weekly repeat reward":"Rewards confirmed"):"Result confirmed"}/>
    {paid ? <RewardMaterials rewards={currencyRows(receipt.rewardAmounts)}/> : <p className="dr-no-payout">{receipt.noRewardReason?noPayout[receipt.noRewardReason]:"No resource reward on this receipt."}</p>}
    {completed&&(receipt.firstClear||receipt.chapterCompleted||receipt.perfectDefense||receipt.endlessMilestone)?<ul className="dr-achievements" aria-label="Confirmed milestones">
      {receipt.firstClear?<li><Check aria-hidden="true" size={16}/> First clear recorded</li>:null}
      {receipt.chapterCompleted?<li><Award aria-hidden="true" size={16}/> Chapter cleared · new checkpoint available</li>:null}
      {receipt.perfectDefense?<li><Shield aria-hidden="true" size={16}/> Perfect Defense achievement</li>:null}
      {receipt.endlessMilestone?<li><Award aria-hidden="true" size={16}/> Endless milestone reached</li>:null}
    </ul>:null}
    <small className="dr-saved-receipt">Saved to your account. Mastery changes only when separately confirmed.</small>
  </section>;
}
