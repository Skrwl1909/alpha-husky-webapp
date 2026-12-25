/** GSAP combat presentation. Visual only: never writes battle state, never
 * moves tap targets, and always restores transforms it owns. */
import gsap from "gsap";
import { noteTacticalFxV2Timeline } from "./flag";

const VERSION = typeof gsap.version === "string" ? gsap.version : "3.15.1";

type TweenTarget = gsap.TweenTarget;

let ctx: gsap.Context | null = null;

function context(): gsap.Context {
  if (!ctx) ctx = gsap.context(() => {});
  return ctx;
}

function fire(kind: string): void {
  noteTacticalFxV2Timeline(kind, VERSION);
}

function visuals(token: Element | null): HTMLElement[] {
  if (!token) return [];
  return [...token.querySelectorAll<HTMLElement>("img.body, .t-skinned-actor, canvas.t-skinned-actor, .t-motion-fallback")]
    .filter((node) => node.offsetParent !== null || node.getClientRects().length > 0);
}

export function killTacticalFxV2(): void {
  try {
    ctx?.revert();
  } catch {
    /* ignore */
  }
  ctx = null;
  try {
    gsap.globalTimeline.clear();
  } catch {
    /* ignore */
  }
}

export function playTurnFocus(root: HTMLElement, activeId: string | null): void {
  const token = activeId ? root.querySelector(`[data-visual-unit="${CSS.escape(activeId)}"]`) : null;
  const marker = token?.querySelector(".t-p2-active-marker");
  const ring = token?.querySelector(".t-ring");
  const cue = root.querySelector(".t-command-cue");
  const strip = root.querySelector(".t-fx-initiative");
  const status = root.querySelector(".t-status");
  const targets = [marker, ring, cue, strip, status].filter(Boolean) as HTMLElement[];
  if (!targets.length) return;
  context().add(() => {
    const tl = gsap.timeline({ defaults: { overwrite: "auto" } });
    if (marker) tl.fromTo(marker, { autoAlpha: 0.35, scale: 0.86 }, { autoAlpha: 1, scale: 1, duration: 0.22, ease: "power2.out" }, 0);
    if (ring) tl.fromTo(ring, { autoAlpha: 0.45 }, { autoAlpha: 1, duration: 0.28, ease: "power1.out" }, 0);
    if (cue) tl.fromTo(cue, { autoAlpha: 0.72 }, { autoAlpha: 1, duration: 0.2, ease: "power1.out" }, 0);
    if (strip) tl.fromTo(strip.querySelectorAll("li"), { autoAlpha: 0.4, y: 4 }, { autoAlpha: 1, y: 0, duration: 0.2, stagger: 0.035, ease: "power2.out" }, 0);
    if (status) tl.fromTo(status, { filter: "brightness(1)" }, { filter: "brightness(1.12)", duration: 0.16, yoyo: true, repeat: 1 }, 0);
    fire("turn");
  });
}

export function playThreatTelegraph(root: HTMLElement): void {
  const tiles = root.querySelectorAll(".t-threat-tile-v2");
  const sources = root.querySelectorAll(".t-threat-source");
  const tethers = root.querySelectorAll(".t-threat-tether-core");
  const markers = root.querySelectorAll(".t-p2-threat-marker");
  if (!tiles.length && !sources.length) return;
  context().add(() => {
    const tl = gsap.timeline({ defaults: { overwrite: "auto" } });
    if (tiles.length) {
      tl.fromTo(tiles, { autoAlpha: 0.35 }, { autoAlpha: 1, duration: 0.18, stagger: 0.03, ease: "power1.out" }, 0);
      tl.to(tiles, { boxShadow: "0 0 14px rgba(255, 112, 96, 0.55)", duration: 0.28, yoyo: true, repeat: 1, stagger: 0.03 }, 0.08);
    }
    if (sources.length) tl.fromTo(sources, { scale: 0.82, autoAlpha: 0.4 }, { scale: 1, autoAlpha: 1, duration: 0.22, stagger: 0.04, ease: "back.out(1.6)" }, 0);
    if (tethers.length) tl.fromTo(tethers, { strokeOpacity: 0.2 }, { strokeOpacity: 1, duration: 0.32, stagger: 0.04 }, 0);
    if (markers.length) tl.fromTo(markers, { scale: 0.7 }, { scale: 1, duration: 0.2, ease: "back.out(2)" }, 0.05);
    fire("threat");
  });
}

export function playAttackLunge(root: HTMLElement, attackerId: string | null, toward?: { x: number; y: number } | null): void {
  if (!attackerId) return;
  const token = root.querySelector(`[data-visual-unit="${CSS.escape(attackerId)}"]`);
  const bodies = visuals(token);
  if (!bodies.length) return;
  const dx = toward ? Math.max(-10, Math.min(10, toward.x)) : 0;
  const dy = toward ? Math.max(-8, Math.min(8, toward.y)) : -4;
  context().add(() => {
    gsap.fromTo(bodies,
      { x: 0, y: 0, scale: 1 },
      { x: dx, y: dy, scale: 1.04, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.out", overwrite: "auto" },
    );
    fire("lunge");
  });
}

export function playImpact(root: HTMLElement, targetId: string | null, hitFrom?: { x: number; y: number } | null): void {
  const field = root.querySelector<HTMLElement>(".t-field");
  const token = targetId ? root.querySelector(`[data-visual-unit="${CSS.escape(targetId)}"]`) : null;
  const bodies = visuals(token);
  const impact = root.querySelector(".t-impact, .t-skill-mastery-impact, .t-confirmed-beat");
  context().add(() => {
    const tl = gsap.timeline({ defaults: { overwrite: "auto" } });
    tl.add(() => field?.classList.add("is-fx-hitstop"));
    tl.to({}, { duration: 0.055 });
    tl.add(() => field?.classList.remove("is-fx-hitstop"));
    if (field) {
      tl.fromTo(field, { x: 0, y: 0 }, { x: 3, y: -2, duration: 0.045, yoyo: true, repeat: 3, ease: "power1.inOut" }, "<");
      tl.set(field, { x: 0, y: 0 });
    }
    if (bodies.length) {
      const rx = hitFrom ? Math.max(-9, Math.min(9, hitFrom.x)) : 6;
      const ry = hitFrom ? Math.max(-7, Math.min(7, hitFrom.y)) : 2;
      tl.fromTo(bodies, { x: 0, y: 0 }, { x: rx, y: ry, duration: 0.08, yoyo: true, repeat: 1, ease: "power2.out" }, "<");
    }
    if (impact) tl.fromTo(impact, { autoAlpha: 0.2, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.16, ease: "power2.out" }, "<");
    fire("impact");
  });
}

export function playFloatCallouts(root: HTMLElement): void {
  const floats = root.querySelectorAll<HTMLElement>(".t-float");
  const consequences = root.querySelectorAll<HTMLElement>(".t-consequence");
  if (!floats.length && !consequences.length) return;
  context().add(() => {
    if (floats.length) {
      gsap.fromTo(floats,
        { autoAlpha: 0, y: 12, scale: 0.78 },
        { autoAlpha: 1, y: -6, scale: 1, duration: 0.26, stagger: 0.04, ease: "back.out(1.8)", overwrite: "auto" },
      );
    }
    if (consequences.length) {
      gsap.fromTo(consequences,
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.03, ease: "power2.out", overwrite: "auto" },
      );
    }
    fire("float");
  });
}

export function playSkillImpact(root: HTMLElement): void {
  const nodes = root.querySelectorAll(".t-sprite-fx, .t-skill-cast, .t-living-directional, .t-skill-mastery-impact");
  if (!nodes.length) return;
  context().add(() => {
    gsap.fromTo(nodes as unknown as TweenTarget, { autoAlpha: 0.45 }, { autoAlpha: 1, duration: 0.18, stagger: 0.02, ease: "power1.out", overwrite: "auto" });
    fire("skill");
  });
}

export function gsapVersion(): string {
  return VERSION;
}
