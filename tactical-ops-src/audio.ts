let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  return ctx;
}

export function unlockAudio(): void {
  const c = getCtx();
  if (c && c.state === "suspended") void c.resume();
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem("tactical-ops-mute", value ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export function loadMuted(): boolean {
  try {
    muted = localStorage.getItem("tactical-ops-mute") === "1";
  } catch {
    muted = false;
  }
  return muted;
}

function beep(freq: number, dur: number, type: OscillatorType, gain = 0.05, delay = 0): void {
  if (muted) return;
  const a = getCtx();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(1e-4, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
  osc.connect(g);
  g.connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// The confirmed hit uses the same two voices and mute/gesture path. These
// envelopes change the material the contact suggests, never the event clock.
export type ContactTone = "steel" | "frost" | "precision" | "claw" | "machine";
const contactTones = {
  steel: [106,.115,"triangle",.069,71,.12,"sine",.038,.012],
  frost: [159,.077,"triangle",.057,272,.063,"sine",.026,.012],
  precision: [254,.060,"triangle",.048,126,.069,"sine",.041,.012],
  claw: [184,.068,"triangle",.052,113,.083,"triangle",.027,.014],
  machine: [116,.086,"sawtooth",.043,66,.097,"triangle",.038,.015],
} as const satisfies Record<ContactTone, readonly [number,number,OscillatorType,number,number,number,OscillatorType,number,number]>;

export function sfx(
  name: "select" | "ui" | "move" | "hit" | "guard" | "heal" | "turn" | "win" | "lose" | "status" | "howl",
  tone?: ContactTone,
): void {
  switch (name) {
    case "select":
      beep(620, 0.06, "triangle", 0.03);
      break;
    case "ui":
      beep(480, 0.05, "square", 0.02);
      break;
    case "move":
      beep(220, 0.08, "sine", 0.03);
      break;
    case "hit":
      if (tone) {
        const [a,dur,shape,gain,b,tail,body,weight,delay]=contactTones[tone];
        beep(a,dur,shape,gain);
        beep(b,tail,body,weight,delay);
        break;
      }
      beep(140, 0.1, "sawtooth", 0.06);
      beep(90, 0.12, "square", 0.03, 0.02);
      break;
    case "guard":
      beep(360, 0.1, "triangle", 0.04);
      break;
    case "heal":
      beep(520, 0.1, "sine", 0.04);
      beep(780, 0.12, "sine", 0.03, 0.05);
      break;
    case "turn":
      beep(180, 0.14, "triangle", 0.04);
      beep(240, 0.12, "sine", 0.03, 0.08);
      break;
    case "win":
      beep(440, 0.16, "triangle", 0.05);
      beep(660, 0.2, "triangle", 0.045, 0.12);
      break;
    case "lose":
      beep(160, 0.22, "sawtooth", 0.04);
      beep(90, 0.28, "sine", 0.04, 0.1);
      break;
    case "howl": {
      // Three small envelopes in the existing mixer. Attack aligns with the
      // board pulse (the early tonic is the short visible intake).
      beep(94, .13, "sine", .035);
      beep(108, .285, "triangle", .086, .106);
      beep(162, .23, "sine", .062, .113);
      beep(218, .30, "triangle", .037, .131);
      beep(328, .19, "sine", .023, .164);
      break;
    }
    case "status":
      beep(400, 0.08, "triangle", 0.03);
      break;
  }
}
