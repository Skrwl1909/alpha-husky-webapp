import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import {
  TACTICAL_FX_V2_EVENT,
  readTacticalFxV2Flag,
  resolveTacticalFxV2Mode,
  type TacticalFxV2Mode,
} from "./flag";
import {
  gsapVersion,
  killTacticalFxV2,
  playAttackLunge,
  playFloatCallouts,
  playImpact,
  playSkillImpact,
  playThreatTelegraph,
  playTurnFocus,
} from "./runtime";

export function useTacticalFxV2Mode(): TacticalFxV2Mode {
  const [mode, setMode] = useState<TacticalFxV2Mode>(() => resolveTacticalFxV2Mode());
  useEffect(() => {
    const refresh = () => setMode(resolveTacticalFxV2Mode());
    const reduced = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    const colors = typeof matchMedia === "function" ? matchMedia("(forced-colors: active)") : null;
    window.addEventListener(TACTICAL_FX_V2_EVENT, refresh);
    reduced?.addEventListener?.("change", refresh);
    colors?.addEventListener?.("change", refresh);
    refresh();
    return () => {
      window.removeEventListener(TACTICAL_FX_V2_EVENT, refresh);
      reduced?.removeEventListener?.("change", refresh);
      colors?.removeEventListener?.("change", refresh);
    };
  }, []);
  return mode;
}

export function useTacticalFxV2(input: {
  rootRef: RefObject<HTMLElement | null>;
  mode: TacticalFxV2Mode;
  activeId: string | null;
  attackingId: string | null;
  impactId: string | null;
  impactKey: number;
  threatKey: string;
  floatKey: string;
  skillKey: string;
  units: readonly { id: string; c: number; r: number }[];
}): void {
  const { rootRef, mode, activeId, attackingId, impactId, impactKey, threatKey, floatKey, skillKey, units } = input;
  const prev = useRef({ activeId, attackingId, impactKey, threatKey, floatKey, skillKey });

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (mode === "off") {
      delete root.dataset.tacticalFxV2;
      delete root.dataset.tacticalFxGsap;
      killTacticalFxV2();
      return;
    }
    root.dataset.tacticalFxV2 = mode;
    if (mode !== "gsap") {
      delete root.dataset.tacticalFxGsap;
      killTacticalFxV2();
      return;
    }
    root.dataset.tacticalFxGsap = gsapVersion();
    if (prev.current.activeId !== activeId) playTurnFocus(root, activeId);
    if (prev.current.threatKey !== threatKey && threatKey) playThreatTelegraph(root);
    if (prev.current.attackingId !== attackingId && attackingId) {
      const attacker = units.find((u) => u.id === attackingId);
      const target = impactId ? units.find((u) => u.id === impactId) : units.find((u) => u.id !== attackingId);
      const toward = attacker && target ? { x: Math.sign(target.c - attacker.c) * 8, y: Math.sign(target.r - attacker.r) * 6 } : null;
      playAttackLunge(root, attackingId, toward);
    }
    if (prev.current.impactKey !== impactKey && impactKey > 0) {
      const target = impactId ? units.find((u) => u.id === impactId) : null;
      const attacker = attackingId ? units.find((u) => u.id === attackingId) : null;
      const hitFrom = target && attacker ? { x: Math.sign(target.c - attacker.c) * 7, y: Math.sign(target.r - attacker.r) * 5 } : null;
      playImpact(root, impactId, hitFrom);
    }
    if (prev.current.floatKey !== floatKey && floatKey) playFloatCallouts(root);
    if (prev.current.skillKey !== skillKey && skillKey) playSkillImpact(root);
    prev.current = { activeId, attackingId, impactKey, threatKey, floatKey, skillKey };
  }, [rootRef, mode, activeId, attackingId, impactId, impactKey, threatKey, floatKey, skillKey, units]);

  useEffect(() => {
    if (mode === "gsap" && readTacticalFxV2Flag()) {
      const root = rootRef.current;
      if (root) {
        playTurnFocus(root, activeId);
        if (threatKey) playThreatTelegraph(root);
      }
    }
    return () => killTacticalFxV2();
    // Mount/activation only; subsequent beats are owned by the layout effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
}
