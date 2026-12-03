import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {existsSync} from "node:fs";
import {
  CAMPAIGN_ORIGIN_BEATS as beats,
  CAMPAIGN_ORIGIN_MISSIONS as missions,
  CAMPAIGN_ORIGIN_SCENES as scenes,
  campaignOriginMissionBeats,
} from "../tactical-ops-src/data/campaignOriginNarrative.ts";

// Snapshot independently extracted from the owner-locked Production Candidate V2,
// sections 3–4, preserving beat order, punctuation, speaker and exact EN copy.
const expectedV2 = "13d55b9b8152c1fee4f34e37f4b502a182400be037488513e6f6a5ece99361ff";
assert.equal(createHash("sha256").update(JSON.stringify(beats)).digest("hex"), expectedV2);
assert.equal(Object.keys(beats).length, 22);
assert.equal(Object.values(beats).flatMap(beat => beat.lines).length, 47);
assert(Object.isFrozen(beats));
for (const beat of Object.values(beats)) {
  assert(Object.isFrozen(beat) && Object.isFrozen(beat.lines));
  for (const line of beat.lines) {
    assert(Object.isFrozen(line));
    assert.deepEqual(Object.keys(line), ["speaker", "en"]);
    assert(["COMMS", "HOWLER"].includes(line.speaker));
  }
}

const mapped = new Set();
assert(Object.isFrozen(missions));
assert.equal(Object.keys(missions).length, 6);
for (const [missionId, config] of Object.entries(missions)) {
  assert(Object.isFrozen(config));
  assert.equal(campaignOriginMissionBeats(missionId), config);
  assert.notEqual(config.success, config.defeat);
  assert.match(config.defeat, /^O[12]-F0[1-3]$/);
  assert.deepEqual(beats[config.defeat].lines.map(line => line.speaker), ["COMMS"]);
  for (const id of Object.values(config)) {
    assert(Object.hasOwn(beats, id));
    mapped.add(id);
  }
}
assert.deepEqual(mapped, new Set(Object.keys(beats)));
assert.equal(campaignOriginMissionBeats("constructor"), undefined);
assert.equal(campaignOriginMissionBeats("field-ops"), undefined);
assert.equal(missions["dead-relay-courier"].success, "O2-02B");
assert.equal(missions["dead-relay-courier"].successTrace, "O2-02A");
assert.equal(missions["dead-relay-hold"].briefTrace, "O2-03T");

assert.deepEqual(Object.keys(scenes), ["O1-00", "O1-06", "O2-00", "O2-06"]);
assert.deepEqual(Object.values(scenes).map(scene => scene.kind), ["cinematic", "static", "static", "cinematic"]);
for (const [id, scene] of Object.entries(scenes)) {
  assert(Object.isFrozen(scene));
  assert.equal(scene.id, id);
  assert.equal(scene.lines, beats[id].lines);
  assert.match(scene.posterFallback, /^\/images\/tactical_ops\/battlefields\/battlefield_(broken_signal|dead_relay)_mobile\.webp$/);
  assert(existsSync(new URL(".." + scene.posterFallback, import.meta.url)));
}
console.log("PASS Campaign Origin V2: exact 22 beats/47 EN lines, six mission mappings and four scene fallbacks");
