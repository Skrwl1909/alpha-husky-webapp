import type { ReactNode } from "react";

export type MissionPrepStep = "mission" | "squad" | "loadout" | "intel";
const preparationSteps: ReadonlyArray<{ id: MissionPrepStep; label: string; purpose: string }> = [
  { id: "mission", label: "MISSION", purpose: "Objective and stakes" },
  { id: "squad", label: "SQUAD", purpose: "Choose your team" },
  { id: "loadout", label: "LOADOUT", purpose: "Review skills and gear" },
  { id: "intel", label: "INTEL", purpose: "Enemy and field details" },
];

/** Presentation only. Does not start a run, fetch data or derive reward eligibility. */
export function MissionPreparation({ current, onSelect }: { current: MissionPrepStep; onSelect(id: MissionPrepStep): void }) {
  return <nav className="t-command-nav t-deploy-command-nav t-command-framed-nav t-op-v3-prep"
    aria-label="Mission preparation sections">
    {preparationSteps.map(({ id, label, purpose }, index) =>
      <button type="button" key={id} className={current === id ? "is-current" : ""}
        title={purpose} aria-pressed={current === id} onClick={() => onSelect(id)}>
        <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <strong>{label}</strong>
      </button>)}
  </nav>;
}

export function OperationPlate({ frame, title, context, art, badge, large = false, children }: {
  frame: string;
  title: string;
  context: string;
  art: ReactNode;
  badge?: ReactNode;
  large?: boolean;
  children?: ReactNode;
}) {
  const story = frame === "t-story-result-hero";
  const briefing = frame.includes("t-deploy-hero");
  return <header className={frame + " t-op-v3-plate"} data-operation-plate={briefing ? "briefing" : "result"}>
    {art}
    {badge}
    <div className={story ? "t-story-result-hero-copy" : briefing ? "t-deploy-hero-copy" : "t-op-v3-result-copy"}>
      <span className={story ? "t-story-result-eyebrow" : "t-kicker"}>{context}</span>
      {large ? <h1 className={story ? undefined : "t-title"}>{title}</h1> : <h2 className="t-title">{title}</h2>}
      {story ? <span className="t-story-result-line" aria-hidden="true" /> : null}
      {children}
    </div>
  </header>;
}

type Recording = "confirmed" | "pending" | "failed" | "unrecorded";
const recordText: Record<Recording, [string, string]> = {
  confirmed: ["RESULT SAVED", "Your mission record is up to date."],
  pending: ["SAVING RESULT…", "Rewards aren’t confirmed yet."],
  failed: ["COULDN’T SAVE RESULT", "Retry to confirm the result and any rewards."],
  unrecorded: ["RESULT NOT SAVED", "Save the result to confirm any rewards."],
};

export function OperationRecord({ state, icon }: { state: Recording; icon?: ReactNode }) {
  const [label, detail] = recordText[state];
  return <div className="t-fr-record t-op-v3-record" role="status" aria-live="polite" aria-atomic="true" data-record-state={state}>
    {icon}
    <div><strong>{label}</strong><p>{detail}</p></div>
  </div>;
}
