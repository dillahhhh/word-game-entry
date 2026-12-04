# Letterforge 🔥

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/dillahhhh/word-game-entry/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/dillahhhh/word-game-entry/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Letterforge** — forge words from a letter rack. Link them to chain the fire.

A small, complete, original word game that runs in desktop Chrome from static
files, with no install and no network. A person plays it from start to finish:
5 rounds × 75 seconds, one rack of 9 letter tiles per round.

## The twist: CHAIN ⛓

Any word can be forged — but if your word shares a letter with the last forged
word, the **chain grows** and every point multiplies: ×2, ×3, ×4, ×5. Break the
link and the chain cools back to ×1. So the skill is not just finding words,
it is finding words that *link*.

Each round also hides one long **GOLDEN WORD** in the rack (e.g. RAINBOWS,
MOUNTAINS, STARLIGHT). Its letters light up in the slots as your forged words
use them — forge the whole word for **+500 points**.

Each round has a **THEME** (Sky, Earth, Night, Spark, Quest): forge a theme
word — marked ★ — for **DOUBLE points**, on top of the chain. The FORGE button
always shows what the spelled word is worth before you spend it, and HINT
(3 per round) spells your best word when you are stuck.

## Rules

1. **SPELL** — Click tiles or type letters to spell a word (3+ letters), then
   press ENTER or FORGE WORD. The button shows the points first.
2. **FORGE** — Forged letters burn away and fresh letters drop in. Longer
   words and rarer letters score more.
3. **CHAIN** — Share a letter with the last forged word to grow the
   multiplier (×2 … ×5).
4. **GOLDEN WORD** — One long word hides in each rack: its letters light up
   in the slots as you use them. Forge the whole word: +500.
5. **THEME ×2** — Each round has a theme: forge a theme word (★) for double
   points, on top of the chain.
6. **HINT** — Stuck? HINT (3 per round) spells your best word for you.
7. **5 ROUNDS × 75 SECONDS** — Score as much as you can before the fire dies.

## Controls

- 🖱️ Click letter tiles and buttons
- ⌨️ Type letters to pick tiles · **Enter** forge · **Backspace** undo ·
  **Esc** clear

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game is the static files under `game/`
(`game/index.html` + ES modules, no build step, no network request).

## Screenshots

The four screenshots in `screenshots/` are real renders of the game in a
browser, staged deterministically with `?shot=start|play|chain|end&seed=7`
(see `shots.json`): the how-to-play card, a round in progress, a hot ×4 chain
with the golden word found, and the game-over card.

## Files

- `game/index.html` — page shell (loads `styles.css` + `src/main.js`)
- `game/styles.css` — the warm forge look: cream, ink, amber
- `game/src/config.js` — rounds, timer, letter values, chain, golden bonus, theme double, hints per round
- `game/src/themes.js` — the theme word lists, one per round theme
- `game/src/words.js` — the dictionary + rack spelling helpers
- `game/src/random.js` — seeded RNG (same seed, same racks)
- `game/src/world.js` — game state and rules (no DOM)
- `game/src/render.js` — everything the player sees (DOM)
- `game/src/input.js` — mouse + keyboard
- `game/src/shots.js` — deterministic screenshot scenes (autopilot plays
  the real rules forward)
- `game/src/main.js` — boot
- `main.ts` — hands `game/` + `screenshots/` in as the entry dossier
- `vendor/makefun-game.ts` — the dossier library, unchanged from the kit
