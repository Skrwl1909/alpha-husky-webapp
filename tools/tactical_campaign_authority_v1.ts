import { stepCampaign } from "../tactical-ops-src/combat/campaignAuthority";

import { planCoordinatedEnemy } from "../tactical-ops-src/combat/squadCoordination";
declare const HOUNDS_ACTIVATION_V1: boolean | undefined;
const houndsV1 = typeof HOUNDS_ACTIVATION_V1 !== "undefined" && HOUNDS_ACTIVATION_V1;

// Private stdin/stdout contract. The Python service supplies the frozen encounter and state.
async function main() {
  process.stdin.setEncoding("utf8");
  let text = "";
  for await (const chunk of process.stdin) {
    text += chunk;
    if (text.length > 256_000) throw Error("recover_input_too_large");
  }
  const { encounter, snapshot, command } = JSON.parse(text);
  if (houndsV1 && (encounter?.missionId !== "broken-signal-breach" || encounter?.rulesContract?.missionRevision !== 1))
    throw Error("invalid_hounds_campaign_scope");
  process.stdout.write(JSON.stringify(stepCampaign(encounter, snapshot, command, houndsV1 ? planCoordinatedEnemy : undefined)));
}

void main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
