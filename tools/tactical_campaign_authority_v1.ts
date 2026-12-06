import { stepCampaign } from "../tactical-ops-src/combat/campaignAuthority";

// Private stdin/stdout contract. The Python service supplies the frozen encounter and state.
async function main() {
  process.stdin.setEncoding("utf8");
  let text = "";
  for await (const chunk of process.stdin) {
    text += chunk;
    if (text.length > 256_000) throw Error("recover_input_too_large");
  }
  const { encounter, snapshot, command } = JSON.parse(text);
  if (import.meta.env.ALPHA_RELAY_TARGET_LOCK_WORKER === "enabled" &&
      (encounter.missionId !== "dead-relay-hold" || encounter.rulesContract?.missionRevision !== 2))
    throw Error("invalid_relay_target_lock_encounter");
  process.stdout.write(JSON.stringify(stepCampaign(encounter, snapshot, command)));
}

void main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
