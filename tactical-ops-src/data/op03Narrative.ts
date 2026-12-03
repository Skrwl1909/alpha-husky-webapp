/** Approved OP03 narrative pack: only C1.0 text and the two ready scenes. */
// Enable additional languages by extending this selection and the player copy.
export const CAMPAIGN_LANGUAGE = "en" as const;
export type StoryLanguage = "en" | "pl";
export type StoryLine = { speaker: "HOWLER" | "COMMS"; en: string; pl?: string };
export type StoryCue = StoryLine & { startMs: number; endMs: number };
export type SceneId = "arrival" | "record" | "dead-air";
type Scene = { durationMs: number; cues: readonly StoryCue[] };

export const OP03_SCENES: Record<Exclude<SceneId,"dead-air">,Scene> = {
  "arrival": {
    "durationMs": 8042,
    "cues": [
      {
        "startMs": 650,
        "endMs": 3450,
        "speaker": "HOWLER",
        "en": "The Dead Relay was secured.",
        "pl": "Dead Relay zostało zabezpieczone."
      },
      {
        "startMs": 4100,
        "endMs": 7750,
        "speaker": "HOWLER",
        "en": "Beyond it, no one could vouch for the road.",
        "pl": "Dalej nikt nie mógł zagwarantować nam drogi."
      }
    ]
  },
  "record": {
    "durationMs": 6042,
    "cues": [
      {
        "startMs": 750,
        "endMs": 2300,
        "speaker": "HOWLER",
        "en": "A record.",
        "pl": "Zapis."
      },
      {
        "startMs": 2850,
        "endMs": 5750,
        "speaker": "HOWLER",
        "en": "It points to an isolated terminal.",
        "pl": "Wskazuje na odizolowany terminal."
      }
    ]
  }
};
export const OP03_LINES: Record<"prologue" | "clear" | "defeat" | "record",readonly StoryLine[]> = {
  "prologue": [
    {
      "speaker": "COMMS",
      "en": "We have a lead beyond the Dead Relay. A patrol holds the approach.",
      "pl": "Mamy trop za Dead Relay. Patrol blokuje podejście."
    },
    {
      "speaker": "HOWLER",
      "en": "And beyond the patrol?",
      "pl": "A za patrolem?"
    },
    {
      "speaker": "COMMS",
      "en": "Nothing we've verified. Clear the approach. Report what you find.",
      "pl": "Nic, co zdołaliśmy potwierdzić. Oczyść podejście. Zgłoś, co znajdziesz."
    }
  ],
  "clear": [
    {
      "speaker": "COMMS",
      "en": "Approach secured. What do you see?",
      "pl": "Podejście zabezpieczone. Co widzisz?"
    },
    {
      "speaker": "HOWLER",
      "en": "Something in the rubble. I'm taking a look.",
      "pl": "Coś wśród gruzów. Zaraz to sprawdzę."
    }
  ],
  "defeat": [
    {
      "speaker": "COMMS",
      "en": "The approach remains unsecured. Regroup before another attempt.",
      "pl": "Podejście pozostaje niezabezpieczone. Przegrupujcie się przed następną próbą."
    }
  ],
  "record": [
    {
      "speaker": "COMMS",
      "en": "Is it genuine?",
      "pl": "Czy to autentyczny zapis?"
    },
    {
      "speaker": "HOWLER",
      "en": "I can't tell. Even if it is, I don't know when it was written.",
      "pl": "Nie potrafię tego stwierdzić. Nawet jeśli tak, nie wiem, kiedy powstał."
    },
    {
      "speaker": "COMMS",
      "en": "Log it as unverified. We'll confirm the rest on site.",
      "pl": "Zapisz go jako niezweryfikowany. Resztę sprawdzimy na miejscu."
    }
  ]
};
