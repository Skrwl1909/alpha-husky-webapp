import type { ComponentProps } from "react";
import { SignalAtlas } from "./signalAtlas/SignalAtlas";

/** The official Skillbook uses only canonical, server-owned Atlas progression. */
export function SkillbookPanel({ onClose, onOpenMastery, target, initialHero, embedded, readOnly }: ComponentProps<typeof SignalAtlas>) {
  return target ? <SignalAtlas onClose={onClose} onOpenMastery={onOpenMastery} initialHero={initialHero} target={target} embedded={embedded} readOnly={readOnly} /> : <SignalAtlas onClose={onClose} onOpenMastery={onOpenMastery} initialHero={initialHero} embedded={embedded} readOnly={readOnly} />;
}
