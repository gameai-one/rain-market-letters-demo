# Rain Market Letters — Chapter One

A small 2D narrative game built by an AI: a rainy-night market, three stalls, six clues, one contested pact, three endings. The hard part wasn't the art — it was keeping the story's truth in one place, and never letting a pretty picture invent a fact the story never authored.

This repo is an example output of the `narrative-browser-game-e2e` workflow; the demo is not a dependency of the skill.

## Run

Serve the repo root over HTTP (the runtime reads the story source and the asset manifest, so HTTP is the reliable path):

```bash
python3 -m http.server
# then open /game/index.html from that server origin
```

Opening `game/index.html` directly as a `file://` still renders the story and a gradient fallback, but the generated backgrounds bind reliably only over HTTP.

## Play

Visit the three stalls, examine clues, talk to the vendors, then go to the gate and decide which version of the missing evening survives the night:

- `protect_pact` — keep the letter private, preserve the fragile agreement
- `expose_pact` — reveal the letter, force public accountability
- `ask_more_proof` — refuse both, reopen the missing evening

The binding choice unlocks only once the clue state actually supports it.

## Deterministic hooks (open the browser console)

```js
window.getState()                 // scene, visited, clues, flags, route, ending
window.__events                   // deterministic event log with state snapshots
window.api.runRoute("protect_pact")
window.api.runAllRoutes()         // drives all three endings
window.api.getAvailableChoices()
```

## Two boundaries this build respects

**Story-truth boundary.** All authored facts live in one story source (`story/s1_story_surface.js`). Generated art and UI may only reflect it; no image may add a character, object, or text the story doesn't already contain — assets that do are rejected and regenerated.

**Evidence boundary (no overclaim).** Proven: a complete first chapter, served locally, all three endings reachable, a clue-gated binding choice, generated backgrounds bound. **Not** proven: cross-browser, mobile-perfect, commercial art lock, or any shipped-product claim.

## How it was built

See the companion skill **`narrative-browser-game-e2e`** for the specialized workflow: freeze a small chapter, make one story file the single source of truth, build a text-complete greybox before visual polish, bind every asset back to the contract, and script every ending route as evidence.

---

License: MIT (see `LICENSE`). Story and art are original to this project.
