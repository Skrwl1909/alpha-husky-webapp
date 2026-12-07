import type { SpawnSpec } from "./units";

export type TacticalPetArchetype = "feral" | "trickster" | "mystic";

export function parseTacticalPetArchetype(role: unknown): TacticalPetArchetype | undefined {
  return role === "feral" || role === "trickster" || role === "mystic" ? role : undefined;
}

/** Only a versioned worker can pass a server-frozen role. Absence retains the original saved kit. */
export function withTacticalPetArchetype(spawns: SpawnSpec[], role?: TacticalPetArchetype): SpawnSpec[] {
  const a2 = role === "feral" ? "pet-brace" : role === "mystic" ? "pet-dampen" : null;
  if (!a2) return spawns;
  return spawns.map(spawn => spawn.defId.startsWith("pet:") && spawn.unitDef ? ({
    ...spawn, unitDef: { ...spawn.unitDef, skillIds: spawn.unitDef.skillIds.map(id => id === "pet-hamstring" ? a2 : id) },
  }) : spawn);
}
