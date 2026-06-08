window.__STORY_SURFACE__ = {
  version: "s1-greybox",
  storyBoundary: {
    status: "durable_story_truth",
    notes: [
      "This file owns authored S1 narrative semantics used by the greybox runtime.",
      "Runtime/UI hooks may consume or display this surface but must not silently add story facts.",
    ],
  },
  runtimeText: {
    latestTalkPrefix: "Latest note:",
    choiceHints: {
      atGate: "Binding choice only becomes honest once the clue state supports it.",
      awayFromGate: "Travel to the market gate to make the chapter-ending choice.",
    },
  },
  initialState: {
    scene: "tea_stall",
    visited: ["tea_stall"],
    clues: {
      qiao_letter_fragment: false,
      repair_receipt: false,
      radio_recording_note: false,
      flower_ribbon: false,
      sealed_letter: false,
      market_gate_notice: false,
    },
    flags: {
      qiao_trust: 0,
      rui_confessed: false,
      miao_warned: false,
      pact_understood: false,
    },
    route: "undecided",
    ending: "",
  },
  routeDetails: {
    undecided: "No binding choice yet.",
    protect_pact: "Protect the pact and keep the missing letter private.",
    expose_pact: "Expose the pact and force the market into public light.",
    ask_more_proof: "Refuse both endings and reopen the missing evening.",
  },
  endings: {
    protect_pact: {
      title: "Ending: Protect the Pact",
      text:
        "Lin folds the sealed letter back into the courier satchel. The market keeps its quiet agreement, but the unanswered gap now belongs to everyone who chose silence.",
    },
    expose_pact: {
      title: "Ending: Expose the Pact",
      text:
        "Lin reads the sealed letter aloud beneath the gate lantern. The pact survives only as public knowledge, and every stall must answer for the night they tried to blur.",
    },
    ask_more_proof: {
      title: "Ending: Ask for More Proof",
      text:
        "Lin refuses the clean reveal. The market gate stays open, the missing evening stays unsettled, and the next chapter begins with a promise to verify every version.",
    },
  },
  scenes: {
    tea_stall: {
      title: "Tea Stall",
      kicker: "Warm lanterns and rain jars",
      text:
        "Aunt Qiao keeps the kettle low and the first letter fragment dry under a chipped bowl. She watches whether Lin comes to protect the market or test it.",
      variants: [
        {
          when: { flags: { qiao_trust: 1 } },
          text: "Qiao now answers directly because Lin returned the fragment before demanding a story.",
        },
      ],
      defaultVariant:
        "Qiao measures every question. Trust has to be earned before she will name the pact aloud.",
      inspect: [
        {
          clue: "qiao_letter_fragment",
          label: "Letter Fragment",
          detail:
            "A torn line suggests someone promised to keep one evening off the books.",
          effects: [{ flag: "qiao_trust", value: 1 }],
        },
      ],
      talk: [
        {
          id: "aunt_qiao",
          label: "Talk to Aunt Qiao",
          detail: "Ask why the tea stall kept a letter piece instead of returning it.",
          responses: [
            {
              when: { clues: ["qiao_letter_fragment"] },
              text:
                "Qiao admits the fragment belonged with a sealed letter Miao never delivered. She says the market survives because some truths arrive late.",
            },
          ],
          defaultResponse:
            "Qiao tells Lin to look before asking. The market remembers who studies the details.",
        },
      ],
    },
    repair_stall: {
      title: "Repair Stall",
      kicker: "Blue work light and damp tools",
      text:
        "Rui has spread radio parts across the counter, but the repair receipt is cleaner than anything else on the bench. Someone wanted one expense remembered exactly.",
      variants: [
        {
          when: { flags: { rui_confessed: true } },
          text:
            "Rui has already admitted he rerouted a message after the storm. His answers are shorter now, but no longer evasive.",
        },
      ],
      defaultVariant:
        "Rui keeps glancing at the market gate whenever Lin mentions the missing evening.",
      inspect: [
        {
          clue: "repair_receipt",
          label: "Repair Receipt",
          detail:
            "The receipt names a radio fix paid for by the tea stall on the same night the courier route disappeared.",
          effects: [{ flag: "rui_confessed", value: true }],
        },
        {
          clue: "radio_recording_note",
          label: "Radio Recording Note",
          detail:
            "A pencil note says the storm cut the signal just after someone asked for more time.",
          requires: ["repair_receipt"],
          effects: [{ flag: "pact_understood", value: true }],
        },
      ],
      talk: [
        {
          id: "rui",
          label: "Talk to Rui",
          detail: "Push Rui on what he heard over the radio that night.",
          responses: [
            {
              when: { clues: ["repair_receipt"] },
              text:
                "Rui confesses he delayed the courier call because Qiao begged for one more hour before the gate ledger closed.",
              effects: [{ flag: "rui_confessed", value: true }],
            },
          ],
          defaultResponse:
            "Rui shrugs and says storms erase plenty of messages. The answer is too practiced to trust.",
        },
      ],
    },
    flower_stall: {
      title: "Flower Stall",
      kicker: "Covered blossoms and a red umbrella",
      text:
        "Miao keeps wilted stems under oiled cloth and watches the sealed letter more carefully than the flowers. This stall decides whether the pact stays personal or becomes a public reckoning.",
      variants: [
        {
          when: { flags: { pact_understood: true } },
          text:
            "Because Lin already understands the pact, Miao drops the last layer of evasion and talks about consequence instead of rumor.",
        },
      ],
      defaultVariant:
        "Miao senses Lin is still assembling the story and only offers fragments that point back to the other stalls.",
      inspect: [
        {
          clue: "flower_ribbon",
          label: "Flower Ribbon",
          detail:
            "The ribbon knot matches the mark on the torn letter fragment, tying Miao to the same courier bundle.",
          effects: [{ flag: "miao_warned", value: true }],
        },
        {
          clue: "sealed_letter",
          label: "Sealed Letter",
          detail:
            "The intact letter confirms the pact was meant to shield a vendor from a public accusation until proof was complete.",
          requires: ["flower_ribbon", "qiao_letter_fragment"],
          effects: [{ flag: "pact_understood", value: true }],
        },
      ],
      talk: [
        {
          id: "miao",
          label: "Talk to Miao",
          detail: "Ask why she kept the sealed letter instead of handing it over.",
          responses: [
            {
              when: { clues: ["sealed_letter"] },
              text:
                "Miao says the letter was never meant to bury the truth forever. It was meant to stop the market from condemning the wrong person too early.",
            },
            {
              when: { flags: { pact_understood: true } },
              text:
                "Miao says proof matters more than speed. If Lin wants a clean ending, Lin will have to choose which risk the market survives.",
            },
          ],
          defaultResponse:
            "Miao says the flowers wilt slower than rumors. She sends Lin back to compare the other clues first.",
        },
      ],
    },
    gate: {
      title: "Market Gate",
      kicker: "Rain drains under the final lantern",
      text:
        "The gate ledger is ready to close. Whatever Lin says here becomes the version the whole market lives with tomorrow morning.",
      variants: [
        {
          when: { flags: { pact_understood: false } },
          text:
            "Lin can stand at the gate now, but the full pact is still obscured. More proof would be the honest route.",
        },
        {
          when: { flags: { qiao_trust: 1, rui_confessed: true, miao_warned: true } },
          text:
            "All three stalls have now shown their side of the missing evening. The ending choice is fully informed.",
        },
      ],
      defaultVariant: "Lin knows enough to choose, but not every witness has spoken plainly yet.",
      inspect: [
        {
          clue: "market_gate_notice",
          label: "Gate Notice",
          detail:
            "The posted rule says accusations become public only when a courier can trace them to first-hand proof.",
          effects: [],
        },
      ],
      talk: [
        {
          id: "gate_memory",
          label: "Review the Missing Evening",
          detail: "Pause at the gate and summarize what the clues actually prove.",
          responses: [
            {
              when: { flags: { pact_understood: true } },
              text:
                "The market delayed one accusation until evidence was stronger. The question is no longer what happened, but what kind of truth the market can survive.",
            },
          ],
          defaultResponse:
            "The clues still point in two directions. Lin can choose patience or rush a version the evidence does not fully support.",
        },
      ],
    },
  },
  choices: [
    {
      id: "protect_pact",
      label: "Protect the Pact",
      detail: "Keep the sealed letter private and preserve the market's fragile agreement.",
      requires: ["sealed_letter", "market_gate_notice"],
    },
    {
      id: "expose_pact",
      label: "Expose the Pact",
      detail: "Reveal the sealed letter and force public accountability.",
      requires: ["sealed_letter", "market_gate_notice"],
    },
    {
      id: "ask_more_proof",
      label: "Ask for More Proof",
      detail: "Refuse both easy answers and reopen the missing evening.",
      requires: ["market_gate_notice"],
    },
  ],
};
