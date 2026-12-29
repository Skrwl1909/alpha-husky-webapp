import { chapterNextMission } from '../data/campaignChapter';
import { BROKEN_SIGNAL, DEAD_RELAY, getMissionDef, missionForContext } from '../data/operations';
import { isRecoverAuthorityRun, type FoundationProgressionState } from '../host/foundationProgression';
import { missionContract } from "../data/fieldContracts";
import type { FieldOpsProgression } from "../host/foundationProgression";
import type { FieldResult, LockdownPlan } from '../data/fieldOps';
import { missionRewardTruth, nextFieldMission } from './missionPurpose';
import { authoritySupported, unresolvedOperation } from '../host/operationAuthority';
import { parseFieldMasteryOpportunity } from "../data/fieldMastery";
import { parseVeteranOpportunity } from '../data/progressionOpportunity';
import { availableAtlasUpgrade, HERO_TITLES } from './signalAtlas/model';
import { getSkill } from '../data/skills';

export type PurposeAction = { missionId: string; title: string; reason: string; tier: 'standard' | 'advanced'; resume: boolean; chapter?: boolean; veteranChallenge?: "pack-extraction-v1"; lockdownPlan?: LockdownPlan; masteryChallenge?: 'relay-lockdown-v1' };
function advancedBuildCheck(objective: NonNullable<ReturnType<typeof getMissionDef>>["objectiveType"] | undefined): string {
  switch (objective) {
    case "INTERCEPT": return "Test reach, slows or a blocker against a fleeing courier.";
    case "HOLD": return "Test how long your holder can stay on the relay while the pack covers it.";
    case "SURVIVE": return "Test rotation of wounded allies and protection before the next hit.";
    case "RECOVER": return "Test mobility and timing around the signal window.";
    default: return "Test your build under this rotation’s directive.";
  }
}
export function nextFieldContract(field?: FieldOpsProgression) {
  if (!field?.fieldContracts?.enabled || !field.board || field.board.nextRotationAt * 1000 <= Date.now()) return null;
  if (field.board.reportVersion !== 3) return null;
  const missionId = field.fieldContracts.eligibleMissionIds.find(id => {
    const contract = missionContract(id);
    return contract && field.board!.activeMissionIds.includes(id) && getMissionDef(id)?.executable
      && !field.fieldContracts!.completed.includes(contract.id);
  });
  const contract = missionId && missionContract(missionId);
  return contract ? { missionId, title: contract.name, reason: contract.objective, tier: "standard", resume: false } as const : null;
}

// Context for an already unlocked, server-saved choice. This is advice, not
// a damage forecast, movement guarantee, selection, or reward check.
export function fieldRendDecision(
  choice: "rend" | "reach-rend",
  objective: NonNullable<ReturnType<typeof getMissionDef>>["objectiveType"] | undefined,
): string {
  if (choice === "rend") return objective === "HOLD"
    ? "Stronger hit when a contester closes in."
    : "Stronger hit if you can get adjacent.";
  if (objective === "HOLD") return "Threaten from two cells without leaving the relay.";
  if (objective === "RECOVER") return "Strike from two cells without stepping off your route.";
  if (objective === "INTERCEPT") return "Reach a fleeing target from two cells if in line of attack.";
  if (objective === "SURVIVE") return "Strike from two cells without moving into melee.";
  return "Trade some direct damage for the option to strike from two cells.";
}

export function reachRendLoadoutMission(p: FoundationProgressionState | null, result: FieldResult | null) {
  if (result?.contractAward?.reward !== "reach-rend") return;
  const field = p?.fieldOps;
  const board = field?.board;
  if (!p?.completed || !p.vnextStartAvailable || field?.activeMissionRun || !field?.fieldContracts?.enabled ||
      !field.fieldContracts.sidegrade || board?.reportVersion !== 3 || board.nextRotationAt * 1000 <= Date.now()) return;
  const regular = board.activeMissionIds.filter(id => {
    const mission = getMissionDef(id);
    return mission?.activity === "FIELD_OP" && mission.executable;
  });
  const contract = nextFieldContract(field);
  return (contract && regular.includes(contract.missionId) ? contract.missionId : undefined)
    || regular.find(id => id !== result.missionId) || regular[0];
}

export function firstUpgradeSupplyGoal(field?: FieldOpsProgression): PurposeAction | null {
  const native = field?.firstRecoverySupplyMissionId === "field-relay-recovery";
  if ((!native && field?.firstUpgradeSupplyMissionId !== "field-relay-recovery") ||
      field?.board?.reportVersion !== 3 || field.board.nextRotationAt * 1000 <= Date.now()) return null;
  return {
    missionId: "field-relay-recovery", title: native ? "FIRST RECOVERY SUPPLY" : "FIRST UPGRADE SUPPLY",
    reason: native ? "Win Standard Relay Recovery for your one-time supply of 12 Scrap for Rustfang Fangs."
      : "Win Standard Relay Recovery for a one-time supply of 8 Scrap for Rustfang Fangs.",
    tier: "standard", resume: false,
  };
}

export function fieldResultNext(p: FoundationProgressionState | null, careerOnly = false): PurposeAction | null {
  const field = p?.fieldOps;
  const regular = commandPurpose(p, careerOnly).primary;
  if (careerOnly) return regular;
  if (regular?.resume || (regular?.missionId === field?.firstUpgradeSupplyMissionId || regular?.missionId === field?.firstRecoverySupplyMissionId)) return regular;
  const contract = p?.vnextStartAvailable ? nextFieldContract(field) : null;
  if (contract && (!careerOnly || authoritySupported(p, contract.missionId))) return contract;
  return regular;
}

/** A single read-only decision hierarchy. Never changes eligibility or the accepted run. */
export function commandPurpose(p: FoundationProgressionState | null | undefined, careerOnly = false): { primary: PurposeAction | null; alternatives: PurposeAction[] } {
  if (!p?.completed) return { primary: null, alternatives: [] };
  const f = p.fieldOps, b = f?.board;
  const available = (id: string) => !careerOnly || Boolean(getMissionDef(id)?.executable && authoritySupported(p, id));
  const activeBoard = !careerOnly || Boolean(b?.nextRotationAt && b.nextRotationAt * 1000 > Date.now());
  const action = (missionId: string, title: string, reason: string, tier: 'standard' | 'advanced' = 'standard', resume = false): PurposeAction => ({ missionId, title, reason, tier, resume });
  const saved = p.chapterActiveMission || f?.activeMissionRun || Object.values(p.operations || {}).find(op => op.activeMissionRun)?.activeMissionRun;
  let primary = saved && getMissionDef(saved.missionId) ? action(saved.missionId, 'FINISH YOUR ACCEPTED MISSION',
    isRecoverAuthorityRun(saved.runId) ? 'Resume from your last confirmed action.' : 'Your squad and mission are saved. Ready to go again from round 1?',
    saved.fieldContext?.directiveTier || 'standard', true) : null;
  if (careerOnly && !saved && unresolvedOperation(p)) return {primary:null, alternatives:[]};
  if (primary && saved?.fieldContext?.masteryChallenge) primary.masteryChallenge = saved.fieldContext.masteryChallenge;
  if (p.tacticalChapter?.status === 'ACTIVE' && p.tacticalChapter.doctrine === 'RECON' && (!saved || saved === p.chapterActiveMission)) {
    const id = chapterNextMission(p.tacticalChapter);
    const recoverOnly = p.chapterActiveMission?.recovery === "abandon_only";
    if (id && (saved || available(id)) && (saved || id !== "field-relay-recovery" || !p.chapterRelayStartsDisabled)) {
      primary = {...action(id, recoverOnly ? "REVIEW SAVED CHAPTER ATTEMPT" : saved ? "FINISH YOUR ACCEPTED CHAPTER RUN" : "CONTINUE GHOST SIGNAL",
        recoverOnly ? "This saved attempt has no server combat to resume. Review it without starting a new run."
          : "Complete the next chapter objective. Chapter progress and Intel advance only on an accepted server result.",
        saved?.fieldContext?.directiveTier || "standard", Boolean(saved)),chapter:true};
    }
  }
  if (!primary && !p.signalTrials?.activeRun) {
    const supply = firstUpgradeSupplyGoal(f);
    if (supply && available(supply.missionId)) primary = supply;
  }
  if (!primary) for (const op of [BROKEN_SIGNAL, DEAD_RELAY]) {
    if (op === DEAD_RELAY) {
      primary = p.vnextStartAvailable ? nextFieldContract(f) : null;
      if (primary && available(primary.missionId)) break;
      primary = null;
    }
    const id = op.orderedMissionIds.find(id => p.operations?.[op.operationId]?.missions[id] === 'available' && available(id));
    if (id) { primary = action(id, 'CONTINUE THE STORY', id === 'dead-relay-courier' ? 'Defeat the courier to open Hold. An early first win can record Courier Trace for delayed Hold reinforcements.' : id.endsWith('hold') ? 'Control the relay to unlock the Guardian.' : id.endsWith('guardian') ? 'Defeat the Guardian to record The Dead Relay campaign completion.' : id.endsWith('commander') ? 'Defeat the commander to complete Broken Signal.' : 'Complete this story objective to unlock the next campaign mission.'); break; }
  }
  const candidates: PurposeAction[] = [];
  if (!primary && b?.nextRotationAt && b.nextRotationAt * 1000 <= Date.now()) return {primary:null, alternatives:[]};
  const veteran = parseVeteranOpportunity(f?.veteranOpportunity, b?.cycleId);
  // A lifetime Atlas credit is finite, not a rotation bonus. Require both
  // authoritative history sources, not a recent victory or a missing record.
  if (!primary && !unresolvedOperation(p) && p.signalAtlasV3 && p.playerGrowth && b?.reportVersion === 3 &&
      b.nextRotationAt * 1000 > Date.now() && p.vnextStartAvailable) {
    const id = b.activeMissionIds.find(id => getMissionDef(id)?.activity === 'FIELD_OP' &&
      getMissionDef(id)?.executable && authoritySupported(p, id) && f?.records[id]?.clearCount === 0 &&
      !p.playerGrowth!.claimedFirstClears.includes(id));
    if (id) primary = action(id, 'FIRST-CLEAR ATLAS POINT',
      'Your lifetime first clear here can earn one Signal Atlas point. Try a different objective and inspect your specialization on the War Table.');
  }
  if (veteran?.status === 'eligible' && veteran.recommendedMissionId && activeBoard && available(veteran.recommendedMissionId) && b?.activeMissionIds.includes(veteran.recommendedMissionId)) {
    const opportunity = action(veteran.recommendedMissionId, 'VETERAN OPPORTUNITY', veteran.reason === 'DIVERSITY_AVAILABLE'
      ? 'Add missing mission or objective diversity with an Advanced victory. No additional credit is promised.'
      : 'Win this Advanced fight for a shot at your Veteran credit. The result confirms what you earn.', 'advanced');
    if (!primary) primary = opportunity;
    else if (primary.title === 'FIRST-CLEAR ATLAS POINT') candidates.push(opportunity);
  }
  if (!primary && f?.masteryPath && (f.commander?.rank || 0) >= 3 && b?.reportVersion === 3) {
    if (f.masteryPath.unlockedChallenge) {
      const recorded = Boolean(f.masteryPath.firstLockdownClear);
      const canRecord = f.masteryPath.firstLockdownClear !== undefined;
      const lockdown = { ...action('field-relay-hold', recorded ? 'RELAY LOCKDOWN · COMPLETED' : 'RELAY MASTERY · 1/1', f.lockdownPlansAvailable ? 'Choose Anchor to defend one tile with slower support, or Crosslink to rotate north, east, then south with normal support. Optional practice; no currency or progression rewards.' : recorded
        ? 'Your first recorded Relay Lockdown clear is saved permanently. Try another holder or squad for optional practice; no further unlock or reward is promised.'
        : canRecord ? 'Relay Mastery recorded. Win Relay Lockdown to save its first completion: hold the exact relay tile while nearby enemies contest it, with a deadline and slower support. No currency or progression rewards.'
        : 'Relay Mastery recorded. Relay Lockdown is available for optional practice: hold the exact relay tile while nearby enemies contest it, with a deadline and slower support. No currency or progression rewards.', 'advanced'), masteryChallenge: f.masteryPath.unlockedChallenge };
      // An already recorded, reward-free challenge must not displace eligible rotation progress.
      // Preserve the finished challenge as a legal optional route when no accepted run exists.
      if (recorded) { if (!careerOnly) candidates.push(lockdown); }
      else if (!careerOnly || (canRecord && available(lockdown.missionId))) primary = lockdown;
    } else {
      const id = b.activeMissionIds.find(id => ['field-relay-hold','field-isolated-hold'].includes(id) && available(id));
      if (id) primary = action(id, 'RELAY MASTERY · 0/1', 'Win this Advanced HOLD to record Relay Mastery and permanently unlock Relay Lockdown. Standard clears and aggregate Advanced totals do not qualify. The next challenge pins the holder to the relay tile under a deadline and slower support.', 'advanced');
    }
  }
  const proofGoal=f?.commanderFrameworkOpportunity??f?.masteryFrameworkOpportunity??f?.companionFrameworkOpportunities?.["ally-03"]??f?.companionFrameworkOpportunities?.[`pet:${p.equippedPet?.id}`];
  const proofWho=f?.commanderFrameworkOpportunity?"Alpha":f?.masteryFrameworkOpportunity?"CNC":f?.companionFrameworkOpportunities?.["ally-03"]?"Shadow":p.equippedPet?.name||"your PET";
  if(!primary&&!unresolvedOperation(p)&&f?.masteryFrameworkAvailable&&b?.nextRotationAt&&b.nextRotationAt*1000>Date.now()&&p.vnextStartAvailable&&proofGoal&&proofGoal.cycleId===b.cycleId&&b.activeMissionIds.includes(proofGoal.missionId)&&authoritySupported(p,proofGoal.missionId)&&getMissionDef(proofGoal.missionId)?.executable){
    primary=action(proofGoal.missionId,proofWho.toUpperCase()+" CAREER PROOF",proofGoal.proofId.startsWith("timed:")?`Deploy ${proofWho} and complete the existing Advanced turn-limit challenge.`:`Deploy ${proofWho} and win this Advanced operation with all three allies standing.`, "advanced");
  }
  if (!primary && !unresolvedOperation(p) && f?.fieldMasteryAvailable && b?.nextRotationAt && b.nextRotationAt*1000>Date.now() && p.vnextStartAvailable) {
    const rows=Object.entries(f.companionFieldMasteryOpportunities||{}).flatMap(([id, raw])=>{
      if(id.startsWith("pet:")&&id!==`pet:${p.equippedPet?.id}`)return [];
      const goal=parseFieldMasteryOpportunity(raw,b.cycleId);
      if(!goal||!b.activeMissionIds.includes(goal.recommendedMissionId)||!authoritySupported(p,goal.recommendedMissionId)||!getMissionDef(goal.recommendedMissionId)?.executable)return [];
      return [{id,goal}];
    });
    rows.sort((a,b)=>["CROSS_TRAINING","NEW_MISSION","SERVICE_RECORD"].indexOf(a.goal.reason)-["CROSS_TRAINING","NEW_MISSION","SERVICE_RECORD"].indexOf(b.goal.reason));
    const row=rows[0];
    if(row){
      const who=row.id==="ally-02"?"CNC":row.id==="ally-03"?"SHADOW":p.equippedPet?.name||"your PET";
      primary=action(row.goal.recommendedMissionId,"FIELD MASTERY",`Deploy with ${who}. ${row.goal.reason==="CROSS_TRAINING"?"A confirmed Advanced win can unlock cross-training progress.":row.goal.reason==="NEW_MISSION"?"A confirmed Advanced win adds a missing operation to this companion's record.":"An eligible Advanced win adds to permanent service."}`, "advanced");
    }
  }
  if (b && (!b.nextRotationAt || b.nextRotationAt * 1000 > Date.now()) && f?.records && f.commander) {
    for (const id of b.activeMissionIds) {
      const base = getMissionDef(id); if (!base || !available(id) || !activeBoard) continue;
      const m = missionForContext(base, { reportVersion: b.reportVersion || 2 });
      const r = f.records[id];
      const truth = missionRewardTruth(m, f);
      if (truth.clear === 'UNKNOWN') continue;
      if (r?.lastClearCycle !== b.cycleId) candidates.push(action(id, 'SECURE A FIELD OP', 'Your first win here is still up for grabs. Take the field!'));
      if (m.challenge && r?.lastChallengeCycle !== b.cycleId) candidates.push(action(id, 'OPTIONAL CHALLENGE', `${m.challenge.label}. ${r?.lastClearCycle === b.cycleId ? "Clear bonus already secured; an eligible challenge can still add progress." : "First win and bonus challenge are still up for grabs."}`));
      if (f.commander.unlockedDirectiveTiers?.includes('advanced') && r?.lastAdvancedCycle !== b.cycleId) candidates.push(action(id, 'ADVANCED CHALLENGE', `${advancedBuildCheck(m.objectiveType)} First Advanced clear of this rotation counts toward its challenge. No extra currency.`, 'advanced'));
    }
    // Prefer unfinished clears, then optional challenges, then Advanced; finished optional practice is last.
    // No accepted run is replaced: saved missions were resolved above.
    const priority = (a: PurposeAction) => a.title === 'SECURE A FIELD OP' ? 0 : a.title === 'OPTIONAL CHALLENGE' ? 1 : a.title === 'ADVANCED CHALLENGE' ? 2 : 3;
    candidates.sort((a, b) => priority(a) - priority(b));
    if (!primary) {
      primary = candidates.shift() || null;
      if (!primary && !careerOnly) {
        const next = nextFieldMission(f);
        const known = b.activeMissionIds.every(id => !!f.records[id]);
        if (next.missionId) primary = action(next.missionId, known ? 'PRACTICE WITH YOUR SQUAD' : 'REVIEW FIELD CONDITIONS', known
          ? `Current clear and challenge goals are recorded${f.commander?.unlockedDirectiveTiers?.includes('advanced') ? ', including Advanced' : ''}. Try another squad or route for practice; no new rotation bonus or rank is promised.`
          : 'Progression eligibility is unavailable. Refresh the War Table or review this mission for practice; no new progress is promised.');
      }
    }
  }
  const used = new Set(primary ? [primary.missionId] : []);
  const alternatives: PurposeAction[] = [];
  if (!saved) for (const title of (primary?.title === 'FIRST-CLEAR ATLAS POINT' ? ['VETERAN OPPORTUNITY', 'OPTIONAL CHALLENGE', 'ADVANCED CHALLENGE'] : ['OPTIONAL CHALLENGE', 'ADVANCED CHALLENGE'])) {
    if (alternatives.length >= 2) break;
    const next = candidates.filter(a => a.title === title && !used.has(a.missionId));
    const lastObjective = getMissionDef(f?.lastResult?.missionId)?.objectiveType;
    const candidate = title === "ADVANCED CHALLENGE" && lastObjective
      ? next.find(a => getMissionDef(a.missionId)?.objectiveType !== lastObjective) ?? next[0] : next[0];
    if (candidate) { alternatives.push(candidate); used.add(candidate.missionId); }
  }
  if (!saved) for (const candidate of candidates) {
    if (alternatives.length >= 2) break;
    if (!used.has(candidate.missionId)) { alternatives.push(candidate); used.add(candidate.missionId); }
  }
  // Preserve access to finished Relay Lockdown as a clearly optional third route.
  // It must never hide the next eligible clear/challenge or an accepted mission.
  if (!saved && alternatives.length < 3) {
    const practice = candidates.find(a => a.title === 'RELAY LOCKDOWN · COMPLETED' && !used.has(a.missionId));
    if (practice) alternatives.push(practice);
  }
  return { primary, alternatives };
}


/** First earned build decision gets priority; later discretionary upgrades never hide a verified mission. */
export function preferCareerBuild(p: FoundationProgressionState | null, primary: PurposeAction | null, firstReward: boolean): boolean {
  return !firstReward && !primary?.resume && (!primary || (p?.playerGrowth?.spentPoints ?? 0) === 0);
}

/** Career labels describe the verified opportunity, not a promised payout. */
export function careerQualification(p: FoundationProgressionState | null | undefined, a: PurposeAction): string {
  if (a.resume) return "SAVED OPERATION · RESUME";
  if (a.masteryChallenge || a.veteranChallenge) return "PRACTICE · NO PROGRESSION REWARD";
  if (a.title === "FIRST UPGRADE SUPPLY" || a.title === "FIRST RECOVERY SUPPLY") return "EQUIPMENT · ONE-TIME SUPPLY";
  if (a.title === "FIRST-CLEAR ATLAS POINT") return "BUILD · LIFETIME FIRST CLEAR";
  if (a.chapter) return "CHAPTER · NEXT OBJECTIVE";
  const m = getMissionDef(a.missionId);
  if (m?.activity !== "FIELD_OP") return "STORY · FIRST CLEAR";
  const field = p?.fieldOps;
  const contract = missionContract(a.missionId);
  if (contract && a.title === contract.name) return "FIELD CONTRACT · UNFINISHED";
  const truth = missionRewardTruth(missionForContext(m, {reportVersion:field?.board?.reportVersion||2}), field);
  if (a.tier === "advanced") return "CAREER · ELIGIBLE ADVANCED OBJECTIVE";
  if (truth.clear === "AVAILABLE") return "FRONT · FIRST CLEAR THIS ROTATION";
  if (truth.clear === "SECURED" && truth.challenge === "AVAILABLE") return "REPEAT · UNFINISHED CHALLENGE";
  return "FIELD OP · CHECK ELIGIBILITY";
}

export function careerBuildReason(p: FoundationProgressionState | null): string | null {
  const available=availableAtlasUpgrade(p);
  if (!available) return null;
  return `BUILD · ${HERO_TITLES[available.heroId]} ${getSkill(available.skillId).name} R${available.rank}: ${available.change}. Return to the War Table to inspect the saved point balance and choose.`;
}

export function careerEmptyReason(p: FoundationProgressionState | null | undefined): string {
  const f=p?.fieldOps,b=f?.board;
  if (!p) return "Career status unavailable. Refresh to check current eligibility.";
  if (!p.completed) return "Finish Tactical Foundation to unlock the War Table.";
  if (!b?.nextRotationAt || b.nextRotationAt*1000<=Date.now()) return "Refresh for current operation eligibility.";
  const complete=b.activeMissionIds.length>0 && b.activeMissionIds.every(id=>{
    const base=getMissionDef(id); if (!base) return false;
    const m=missionForContext(base,{reportVersion:b.reportVersion||2});
    const truth=missionRewardTruth(m,f);
    return truth.clear === "SECURED" && ["SECURED","NOT_APPLICABLE"].includes(truth.challenge) &&
      (!f.commander?.unlockedDirectiveTiers?.includes("advanced") || f.records?.[id]?.lastAdvancedCycle===b.cycleId);
  });
  return complete ? "Current rotation goals are recorded. Play an existing operation for practice or return after the rotation. No new rotation bonus is promised." : "No new eligible career objective confirmed. Browse operations or refresh to check what is available.";
}

/** Only canonical receipt fields justify an earned or changed claim. */
export function fieldResultPurpose(r: FieldResult): { earned: string; exhausted: string; changed: string; future: string } {
  if (r.veteranChallenge) return {earned:'Optional Veteran practice recorded. No currency or progression.',exhausted:'No eligible progress from practice.',changed:'No regional change.',future:'Return to an eligible Advanced Field Op.'};
  if (r.lockdownPlan) return {
    earned: `Server accepted ${r.lockdownPlan === 'anchor' ? 'Anchor' : 'Crosslink'} · ${r.victory ? 'objective completed' : 'attempt failed'}. No currency, Commander or Pack Mastery progress.`,
    exhausted: 'Optional practice; permanent Relay Mastery access preserved.',
    changed: 'Accepted plan recorded; no regional change.',
    future: r.lockdownPlan === 'anchor' ? 'Try Crosslink: rotate between three relay checkpoints with normal support recharge.' : 'Try Anchor: hold one tile with slower support recharge.' };
  if (r.masteryChallenge) return {
    earned: 'Optional challenge result recorded. No currency, Commander or Pack Mastery progress.',
    exhausted: r.victory ? r.lockdownFirstClear ? 'First recorded Relay Lockdown clear saved permanently.' : 'This Relay Lockdown attempt completed. Relay Mastery remains 1/1.' : 'Relay Lockdown failed. Your permanent unlock is preserved.',
    changed: r.firstLockdownClear ? 'Lockdown completion is permanently recorded. No regional change or additional unlock.' : 'No permanent Lockdown completion confirmed by this receipt. No regional change.',
    future: r.victory ? 'Try a different holder or squad in Relay Lockdown; no additional progression reward.' : 'Keep an ally on the exact relay tile and clear adjacent contesters before round 7.' };
  const earned = r.rewardAmountsAvailable === false ? `Character reward amounts unavailable · ${r.progressEarned} Commander points recorded` : `${r.xpGranted} EXP · ${r.bonesGranted} Bones · ${r.progressEarned} Commander points recorded`;
  const clear = !r.victory ? 'No clear recorded. No victory bonus earned.'
    : r.firstCycleSecure === false ? r.regionalApplied ? 'Clear bonus already secured this rotation.' : 'No current-rotation clear bonus recorded.'
    : r.firstCycleSecure === true ? 'First clear recorded this rotation.' : 'Clear bonus eligibility not supplied; only the amounts above are confirmed.';
  const exhausted = `${clear} ${r.legacyReport ? 'Challenge unmeasured in this receipt.' : !r.challengeSuccess ? 'Optional challenge not completed; no challenge bonus confirmed.' : r.challengeBonus > 0 ? `Challenge completed · +${r.challengeBonus} bonus recorded.` : 'Challenge completed; no new challenge bonus recorded.'}`;
  const changed = r.regionalApplied && r.pressureBefore !== r.pressureAfter ? `Signal Pressure ${r.pressureBefore} → ${r.pressureAfter}.`
    : r.frontJustSecured ? 'Current rotation front secured.' : 'No regional change confirmed by this receipt.';
  const future = r.masteryChanges?.some(x=>x.fieldMastery?.framework?.unlocked) ? "New career option earned. Review your companion in Pack Mastery; choose a new approach or keep your current advanced option." : r.masteryChanges?.some(x=>x.fieldMastery?.framework) ? "Career proof recorded. Review your portfolio and choose a different eligible Advanced objective." : r.masteryChanges?.some(x=>x.fieldMastery?.unlocked) ? 'New Field Mastery capability earned. Review Pack Mastery in the War Table and choose how to use it in the next operation.' : r.masteryUnlocked ? 'Relay Mastery recorded · 1/1. Relay Lockdown is permanently unlocked, including outside the base mission rotation.' : r.regionalApplied && r.pressureBefore >= 2 && r.pressureAfter < 2
    ? 'New relevant Field Ops delay reinforcements by 1 round. Already accepted runs keep their original timing.'
    : r.regionalApplied && r.pressureBefore < 2 && r.pressureAfter >= 2
      ? 'New relevant Field Ops use scheduled reinforcement timing. Already accepted runs keep their original timing.'
      : r.advancedUnlocked ? 'Advanced conditions are now available in eligible mission briefs.'
      : 'No new battle modifier confirmed. Use your saved squad abilities or attempt an unfinished challenge.';
  return { earned, exhausted, changed, future };
}
