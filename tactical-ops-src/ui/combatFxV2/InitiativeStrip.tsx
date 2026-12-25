import { useBattleStore } from "../../store/battleStore";

/** Read-only initiative preview. Pointer-transparent; combat order stays engine-owned. */
export function InitiativeStrip() {
  const queue = useBattleStore((s) => s.queue);
  const units = useBattleStore((s) => s.battle.units);
  const activeId = useBattleStore((s) => s.battle.activeId);
  const rows = (queue.length ? queue : activeId ? [activeId] : [])
    .map((id) => units.find((u) => u.id === id && !u.defeated))
    .filter((u): u is NonNullable<typeof u> => !!u)
    .slice(0, 5);
  if (!rows.length) return null;
  return (
    <ol className="t-fx-initiative" aria-label="Upcoming turn order">
      {rows.map((unit, index) => (
        <li
          key={unit.id + ":" + index}
          className={`${unit.team}${index === 0 && unit.id === activeId ? " is-active" : ""}`}
          data-initiative-index={index}
          title={unit.name}
          aria-label={`${index === 0 && unit.id === activeId ? "Now" : "Upcoming"}: ${unit.name}`}
        >
          <b>{index === 0 && unit.id === activeId ? "NOW" : index + 1}</b>
          <span>{unit.name}</span>
        </li>
      ))}
    </ol>
  );
}
