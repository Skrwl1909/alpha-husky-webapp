import { parseLootHonors } from "../data/lootHonors";

// Ephemeral presentation cue. Only a successful settlement response can queue it.
// Canonical reads/restores and REPLAYED responses deliberately never queue it.
const pending = new Map<string, number>();
const played = new Set<string>();

export function queueRewardBeat(key: string) {
  if (played.has(key)) return;
  if (pending.size >= 32) pending.delete(pending.keys().next().value!);
  pending.set(key, Date.now());
}

export function queueLootBeat(raw: unknown, runId: string, missionId: string, victory: boolean) {
  const result = parseLootHonors(raw, runId, missionId, victory);
  if (result.state !== "confirmed") return;
  const {equipment, unlocks, currencies, receiptId} = result.receipt;
  if (equipment.length || unlocks.length || currencies.some(reward => reward.amount > 0)) queueRewardBeat(receiptId);
}

export function takeRewardBeat(key: string) {
  const time = pending.get(key);
  pending.delete(key);
  if (time === undefined || Date.now() - time > 5000 || played.has(key)) return false;
  played.add(key);
  try {
    const marker = "alpha-tactical-reward-reveal:" + key;
    if (window.sessionStorage.getItem(marker) === "1") return false;
    window.sessionStorage.setItem(marker, "1");
  } catch { /* Direct-response gating still holds when storage is unavailable. */ }
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
