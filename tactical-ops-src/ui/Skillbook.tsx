import type { ComponentProps } from "react";
import { SignalAtlas } from "./signalAtlas/SignalAtlas";

/** The official Skillbook uses only canonical, server-owned Atlas progression. */
export function SkillbookPanel({ onClose, onOpenLoadout, onOpenMastery, onOpenPet, target, initialHero, initialPermanentSkill, embedded, readOnly }: ComponentProps<typeof SignalAtlas>) {
  return target ? <SignalAtlas onClose={onClose} onOpenLoadout={onOpenLoadout} onOpenMastery={onOpenMastery} onOpenPet={onOpenPet} initialHero={initialHero} initialPermanentSkill={initialPermanentSkill} target={target} embedded={embedded} readOnly={readOnly} /> : <SignalAtlas onClose={onClose} onOpenLoadout={onOpenLoadout} onOpenMastery={onOpenMastery} onOpenPet={onOpenPet} initialHero={initialHero} initialPermanentSkill={initialPermanentSkill} embedded={embedded} readOnly={readOnly} />;
}
