import type {StoryLine} from "./op03Narrative";

/** Owner-locked Campaign Origin V2. This module contains copy and identifiers only.
 * Playback, canonical milestones and presentation state are owned by their callers.
 */
function beat(title: string, ...lines: Readonly<StoryLine>[]) {
  return Object.freeze({title, lines:Object.freeze(lines.map(line=>Object.freeze(line)))});
}

export const CAMPAIGN_ORIGIN_BEATS = Object.freeze({
  "O1-00": beat("The Fading Signal",
    {speaker:"COMMS", en:"Howler, do you read me?"},
    {speaker:"HOWLER", en:"I copy."},
    {speaker:"COMMS", en:"We're losing a relay signal. HOUND patrol on the perimeter. If that signal disappears, we've got another blind spot."},
    {speaker:"HOWLER", en:"Then let's get it back."},
  ),
  "O1-01": beat("Breach",
    {speaker:"COMMS", en:"The patrol is blocking the approach. Clear the perimeter. The relay is our priority."},
  ),
  "O1-02": beat("Breach",
    {speaker:"COMMS", en:"Perimeter clear. Can you reach the terminal?"},
    {speaker:"HOWLER", en:"We've got a way in."},
  ),
  "O1-03": beat("Recover Signal",
    {speaker:"COMMS", en:"The terminal is still within reach. Get the signal back. Taking out every hostile isn't the objective."},
  ),
  "O1-04": beat("Signal received",
    {speaker:"COMMS", en:"Howler. Signal received."},
    {speaker:"HOWLER", en:"Anything else moving out there?"},
    {speaker:"COMMS", en:"Another hostile contact. BRUTE class."},
  ),
  "O1-05": beat("Signal Commander",
    {speaker:"COMMS", en:"BRUTE Leader confirmed. HOUND units are still active in the area."},
    {speaker:"HOWLER", en:"We'll take the Commander."},
  ),
  "O1-06": beat("One Signal Back",
    {speaker:"COMMS", en:"Commander down. Signal recovered."},
    {speaker:"HOWLER", en:"Any other relays?"},
    {speaker:"COMMS", en:"There's another relay we're trying to locate. No confirmed coordinates yet."},
    {speaker:"HOWLER", en:"Keep me posted."},
  ),
  "O2-00": beat("The Next Relay",
    {speaker:"COMMS", en:"Howler. We've picked up a lead on the next relay. HOUND is moving intel out of the area."},
    {speaker:"HOWLER", en:"The relay coordinates?"},
    {speaker:"COMMS", en:"That's what we're after. The courier is already moving."},
    {speaker:"HOWLER", en:"I'll cut it off."},
  ),
  "O2-01": beat("The Courier",
    {speaker:"COMMS", en:"The courier is heading for the south-east exit. Don't let it get away."},
    {speaker:"HOWLER", en:"The courier comes first."},
  ),
  "O2-02A": beat("Courier Trace recorded",
    {speaker:"COMMS", en:"Coordinates recovered. Courier trace recorded."},
    {speaker:"HOWLER", en:"Can you use it?"},
    {speaker:"COMMS", en:"That gives us more to work with."},
  ),
  "O2-02B": beat("Coordinates only",
    {speaker:"COMMS", en:"Coordinates recovered. No courier trace recorded."},
    {speaker:"HOWLER", en:"Coordinates are what we came for."},
  ),
  "O2-03": beat("Relay Under Fire",
    {speaker:"COMMS", en:"We've located the relay. HOUND is moving to contest the position."},
    {speaker:"HOWLER", en:"What's our priority?"},
    {speaker:"COMMS", en:"Keep control of the relay. We need that position held."},
    {speaker:"HOWLER", en:"We hold the relay."},
  ),
  "O2-03T": beat("Relay Under Fire",
    {speaker:"COMMS", en:"Trace is in. Expect their timing to differ."},
  ),
  "O2-04": beat("Relay Under Fire",
    {speaker:"COMMS", en:"Position secured. Guardian access confirmed."},
    {speaker:"HOWLER", en:"Guardian next."},
  ),
  "O2-05": beat("Relay Guardian",
    {speaker:"COMMS", en:"The Guardian is still active. Expect HOUND support from the flank. How you take it is your call."},
    {speaker:"HOWLER", en:"Flank noted. The Guardian is the job."},
  ),
  "O2-06": beat("Beyond the Relay",
    {speaker:"HOWLER", en:"Guardian down."},
    {speaker:"COMMS", en:"Confirmed. Good work, Howler. We've got coordinates for the next patrol."},
    {speaker:"HOWLER", en:"Anything beyond the relay?"},
    {speaker:"COMMS", en:"Stand by. I'll send what we have when it's ready."},
  ),
  "O1-F01": beat("Breach",
    {speaker:"COMMS", en:"The approach is still blocked. Regroup."},
  ),
  "O1-F02": beat("Recover Signal",
    {speaker:"COMMS", en:"Signal recovery isn't confirmed. Regroup before another attempt."},
  ),
  "O1-F03": beat("Signal Commander",
    {speaker:"COMMS", en:"We don't have confirmation the Commander is down. Regroup."},
  ),
  "O2-F01": beat("The Courier",
    {speaker:"COMMS", en:"We don't have the coordinates. Regroup before another attempt."},
  ),
  "O2-F02": beat("Relay Under Fire",
    {speaker:"COMMS", en:"We haven't secured the position. Regroup."},
  ),
  "O2-F03": beat("Relay Guardian",
    {speaker:"COMMS", en:"The Guardian's defeat isn't confirmed. Regroup."},
  ),
});

export type CampaignOriginBeatId = keyof typeof CAMPAIGN_ORIGIN_BEATS;
export type CampaignOriginSceneId = "O1-00" | "O1-06" | "O2-00" | "O2-06";

type MissionBeats = Readonly<{
  opening?: CampaignOriginSceneId;
  brief: CampaignOriginBeatId;
  briefTrace?: CampaignOriginBeatId;
  success: CampaignOriginBeatId;
  successTrace?: CampaignOriginBeatId;
  defeat: CampaignOriginBeatId;
}>;

// The Courier baseline is a success. Only the authoritative first-clear Trace
// may select successTrace. HOLD's briefTrace additionally requires accepted rules.
export const CAMPAIGN_ORIGIN_MISSIONS = Object.freeze({
  "broken-signal-breach": Object.freeze({opening:"O1-00", brief:"O1-01", success:"O1-02", defeat:"O1-F01"} satisfies MissionBeats),
  "broken-signal-recover": Object.freeze({brief:"O1-03", success:"O1-04", defeat:"O1-F02"} satisfies MissionBeats),
  "broken-signal-commander": Object.freeze({brief:"O1-05", success:"O1-06", defeat:"O1-F03"} satisfies MissionBeats),
  "dead-relay-courier": Object.freeze({opening:"O2-00", brief:"O2-01", success:"O2-02B", successTrace:"O2-02A", defeat:"O2-F01"} satisfies MissionBeats),
  "dead-relay-hold": Object.freeze({brief:"O2-03", briefTrace:"O2-03T", success:"O2-04", defeat:"O2-F02"} satisfies MissionBeats),
  "dead-relay-guardian": Object.freeze({brief:"O2-05", success:"O2-06", defeat:"O2-F03"} satisfies MissionBeats),
});

export type CampaignOriginMissionId = keyof typeof CAMPAIGN_ORIGIN_MISSIONS;

export function campaignOriginMissionBeats(missionId: string): MissionBeats | undefined {
  if (!Object.prototype.hasOwnProperty.call(CAMPAIGN_ORIGIN_MISSIONS, missionId)) return undefined;
  return CAMPAIGN_ORIGIN_MISSIONS[missionId as CampaignOriginMissionId];
}

const BROKEN_SIGNAL_FALLBACK = "/images/tactical_ops/battlefields/battlefield_broken_signal_mobile.webp";
const DEAD_RELAY_FALLBACK = "/images/tactical_ops/battlefields/battlefield_dead_relay_mobile.webp";

// Existing public battlefield art is the neutral fallback, never a public URL
// for a protected narrative asset. Titles and text are eligibility-gated in UI.
function scene(id: CampaignOriginSceneId, kind: "cinematic" | "static", titleCard: string, posterFallback: string) {
  return Object.freeze({id, title:CAMPAIGN_ORIGIN_BEATS[id].title, kind, titleCard, posterFallback, lines:CAMPAIGN_ORIGIN_BEATS[id].lines});
}

export const CAMPAIGN_ORIGIN_SCENES = Object.freeze({
  "O1-00": scene("O1-00", "cinematic", "OPERATION 01 — BROKEN SIGNAL", BROKEN_SIGNAL_FALLBACK),
  "O1-06": scene("O1-06", "static", "OPERATION COMPLETE — SIGNAL RECOVERED", BROKEN_SIGNAL_FALLBACK),
  "O2-00": scene("O2-00", "static", "OPERATION 02 — THE DEAD RELAY", DEAD_RELAY_FALLBACK),
  "O2-06": scene("O2-06", "cinematic", "OPERATION COMPLETE — THE DEAD RELAY SECURED", DEAD_RELAY_FALLBACK),
} satisfies Record<CampaignOriginSceneId, ReturnType<typeof scene>>);
