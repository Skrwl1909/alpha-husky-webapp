import { parseTacticalPetArchetype, type TacticalPetArchetype } from "./tacticalPetArchetypes";
import type { UnitDef } from "../combat/types";

export interface TacticalPet {
  id: string;
  name: string;
  img: string;
  relayHoldRole?: TacticalPetArchetype;
  survivalRole?: TacticalPetArchetype;
  frameworkRole?: TacticalPetArchetype;
}

export function parseTacticalPet(raw: unknown): TacticalPet | null {
  if (!raw || typeof raw !== "object") return null;
  const pet = raw as Record<string, unknown>;
  if (typeof pet.id !== "string" || !pet.id.trim() || typeof pet.name !== "string" || !pet.name.trim()) return null;
  if (typeof pet.img !== "string" || !/^https:\/\//.test(pet.img)) return null;
  const role=parseTacticalPetArchetype(pet.relayHoldRole);
  const survival=parseTacticalPetArchetype(pet.survivalRole);
  const frameworkRole=parseTacticalPetArchetype(pet.frameworkRole);
  return { id: pet.id, name: pet.name, img: pet.img, ...(role ? {relayHoldRole:role} : {}), ...(survival ? {survivalRole:survival} : {}), ...(frameworkRole?{frameworkRole}: {}) };
}

export function tacticalPetDef(pet: TacticalPet): UnitDef {
  return {
    defId: `pet:${pet.id}`, name: pet.name, team: "ally", role: "companion",
    hp: 78, atk: 18, def: 6, spd: 13, move: 4,
    sprite: pet.img, portrait: pet.img,
    skillIds: ["pet-bite", "pet-hamstring"],
  };
}
