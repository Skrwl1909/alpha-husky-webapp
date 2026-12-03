import type {StoryLine} from "./op03Narrative";
/** Approved V3 English text, unchanged. */
export const C11_LINES={
  "DA-00": [
    {
      "speaker": "COMMS",
      "en": "Two ways to the terminal. Neither comes with guarantees."
    },
    {
      "speaker": "HOWLER",
      "en": "Then we choose which risk we take."
    },
    {
      "speaker": "COMMS",
      "en": "Remember: someone else may be relying on what you bring back."
    }
  ],
  "DA-01D": [
    {
      "speaker": "HOWLER",
      "en": "We'll take the shorter way in. We'll deal with the return when it comes."
    }
  ],
  "DA-01S": [
    {
      "speaker": "HOWLER",
      "en": "We'll take the pressure on the way in. Make the return count."
    }
  ],
  "DA-03": [
    {
      "speaker": "HOWLER",
      "en": "The signature checks out. But the report is out of date."
    },
    {
      "speaker": "COMMS",
      "en": "And the relay signal?"
    },
    {
      "speaker": "HOWLER",
      "en": "No relay signal from Blackglass Reach."
    },
    {
      "speaker": "COMMS",
      "en": "Can you establish why?"
    },
    {
      "speaker": "HOWLER",
      "en": "Not from this terminal."
    }
  ],
  "DA-04": [
    {
      "speaker": "COMMS",
      "en": "Recover the key. Whoever takes it carries it out."
    }
  ],
  "DA-05": [
    {
      "speaker": "COMMS",
      "en": "Key recovered. Get its bearer to extraction."
    }
  ],
  "DA-05D": [
    {
      "speaker": "HOWLER",
      "en": "We got here fast. Now comes the harder part."
    }
  ],
  "DA-05S": [
    {
      "speaker": "HOWLER",
      "en": "We did the hard part getting in. Use the opening."
    }
  ],
  "DA-06_FAILURE": [
    {
      "speaker": "COMMS",
      "en": "We don't have confirmed extraction of the bearer. The operation remains unresolved."
    }
  ],
  "SR-01": [
    {
      "speaker": "COMMS",
      "en": "Do we mark the route clear?"
    },
    {
      "speaker": "HOWLER",
      "en": "No. Someone else will walk this road on our word."
    },
    {
      "speaker": "COMMS",
      "en": "Then tell me what you can sign."
    },
    {
      "speaker": "HOWLER",
      "en": "The record is genuine. No relay signal from Blackglass Reach. That's what I know."
    },
    {
      "speaker": "COMMS",
      "en": "Understood. Route remains unverified."
    }
  ]
} as const satisfies Record<string,readonly StoryLine[]>;
