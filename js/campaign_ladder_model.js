/** Server-owned Phase 1 ladder read model, shared by Campaign and Reward Guide. */
export const LADDER_STATE = "/webapp/tactical-foundation/campaign/ladder/state";
export const LADDER_CLAIM = "/webapp/tactical-foundation/campaign/ladder/claim";
export const OPERATIONS = ["op01", "op02", "op03"];
const KEYS = [["xp", "XP"], ["bones", "Bones"], ["scrap", "Scrap"], ["runeDust", "Rune Dust"],
  ["shards", "Selector Slot Shard"], ["atlasPoints", "Signal Atlas point"]];
const object = value => value && typeof value === "object" && !Array.isArray(value);
const safeId = value => typeof value === "string" && /^[a-z0-9_-]{1,96}$/i.test(value);
const safeAmount = value => Number.isSafeInteger(value) && value >= 0;

function amounts(raw) {
  if (!object(raw)) return null;
  const values = {};
  for (const [key] of KEYS) {
    const value = raw[key] === undefined ? 0 : raw[key];
    if (!safeAmount(value)) return null;
    values[key] = value;
  }
  return Object.values(values).some(value => value > 0) ? values : null;
}

export function slotLabel(value) {
  return value === "offhand" ? "Offhand" : value.slice(0, 1).toUpperCase() + value.slice(1);
}

export function rewardLine(reward, slot) {
  return KEYS.filter(([key]) => reward[key] > 0).map(([key, label]) =>
    "+" + reward[key] + " " + label +
    ((key === "shards" || key === "atlasPoints") && reward[key] !== 1 ? "s" : "") +
    (key === "shards" && slot ? " · " + slotLabel(slot) : "")
  ).join(" · ");
}

function receipt(raw, rewardId) {
  if (!object(raw) || !safeId(raw.id)) return null;
  if (raw.rewardId !== undefined && raw.rewardId !== rewardId) return null;
  if (raw.slot != null && (typeof raw.slot !== "string" || !/^[a-z]+$/.test(raw.slot))) return null;
  if (raw.runId != null && (typeof raw.runId !== "string" || !raw.runId || raw.runId.length > 192)) return null;
  const reward = amounts(raw.reward);
  return reward ? {id: raw.id, reward, slot: raw.slot ?? undefined, runId: raw.runId ?? undefined} : null;
}

export function parseLadderResponse(raw) {
  const ladder = raw?.ladder;
  if (raw?.ok !== true || !object(ladder) || typeof ladder.enabled !== "boolean" || !Array.isArray(ladder.rewards)) return null;
  if (ladder.rewards.length > 64) return null;
  const rows = new Map();
  for (const row of ladder.rewards) {
    if (!object(row) || !safeId(row.id) || rows.has(row.id) || !OPERATIONS.includes(row.operationId) ||
        !["first-clear", "operation-cache"].includes(row.kind) ||
        !["locked", "claimable", "claimed"].includes(row.status) ||
        typeof row.label !== "string" || !row.label.trim() || row.label.length > 120) return null;
    const reward = amounts(row.reward);
    if (!reward) return null;
    const slots = row.slots ?? [];
    if (!Array.isArray(slots) || slots.length > 9 || new Set(slots).size !== slots.length ||
        slots.some(slot => typeof slot !== "string" || !/^[a-z]{1,16}$/.test(slot)) ||
        (row.kind === "first-clear" && slots.length) ||
        (row.kind === "operation-cache" && row.status === "claimable" && !slots.length)) return null;
    const earned = receipt(row.receipt, row.id);
    if (row.status === "claimed" && (!earned || (row.kind === "operation-cache" && !earned.slot)
        || (row.kind === "first-clear" && earned.slot) || (earned.slot && slots.length && !slots.includes(earned.slot)))) return null;
    rows.set(row.id, {
      id: row.id, operationId: row.operationId, kind: row.kind, status: row.status, label: row.label.trim(),
      reward, slots, receipt: row.status === "claimed" ? earned : null
    });
  }
  return {enabled: ladder.enabled, rewards: [...rows.values()].filter(row => ladder.enabled || row.status === "claimed")};
}

export function receiptForRun(ladder, rewardId, runId) {
  const receipt = ladder?.rewards.find(row => row.id === rewardId && row.kind === "first-clear" && row.status === "claimed")?.receipt;
  return runId && receipt?.runId === runId ? receipt : null;
}

export function visibleRewardLabel(row) {
  // Keep unearned OP03 story beats out of discovery previews.
  if (row.operationId === "op03" && row.status === "locked") {
    return row.kind === "operation-cache" ? "Operation Cache" : "First clear";
  }
  return row.label;
}
