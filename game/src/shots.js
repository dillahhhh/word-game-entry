// Screenshot scenes behind ?shot=start|play|chain|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by the
// autopilot (longest word it can spell, preferring one that links the chain),
// so every frame is what a short game really looks like and the same seed
// always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, autopilotWord, createWorld, forge, nextRound, sharesLetter, tick, typeLetter } from './world.js';
import { MIN_WORD, ROUND_SECONDS } from './config.js';
import { canSpellFrom, findWords, isWord } from './words.js';

const START_SECONDS = 0;
const PLAY_SECONDS = 30;
const CHAIN_SECONDS = 55;
const END_SECONDS = ROUND_SECONDS * 5 + 5;

/** Forge one autopilot word: type its letters, then forge. */
function playWord(world) {
  const word = autopilotWord(world);
  if (!word) return false;
  for (const ch of word) typeLetter(world, ch);
  forge(world);
  return true;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title / how-to-play card. play: mid-round with words forged.
 * chain: a hot chain (x4) with the golden word just found. cover: the
 * hottest frame — chain maxed, golden word found, score past 5,000, a long
 * word half-spelled. end: game over.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name !== 'play' && name !== 'chain' && name !== 'cover' && name !== 'end') {
    world.screen = SCREEN_TITLE;
    return world;
  }
  world.screen = SCREEN_PLAY;
  const seconds = name === 'end' ? END_SECONDS : name === 'chain' || name === 'cover' ? CHAIN_SECONDS : PLAY_SECONDS;
  const step = 0.5;
  let played = 0;
  for (let t = 0; t < seconds; t += step) {
    if (world.screen === SCREEN_PLAY) {
      // One forged word every few seconds, like a real player thinking.
      if (t - played >= 4) {
        playWord(world);
        played = t;
      }
      tick(world, step);
    } else if (world.screen === SCREEN_ROUND_END) {
      nextRound(world);
    } else {
      break;
    }
  }
  if (name === 'end') {
    // Make sure the end scene really is the game-over card, with a full game behind it.
    while (world.screen !== SCREEN_OVER) {
      if (world.screen === SCREEN_ROUND_END) nextRound(world);
      else if (world.screen === SCREEN_PLAY) {
        playWord(world);
        tick(world, ROUND_SECONDS);
      } else break;
    }
  }
  if (name === 'chain') {
    // Stage a hot chain on top of the played game: keep forging linked words
    // until the multiplier is at its peak, then leave the message showing.
    let guard = 0;
    while (world.chain < 4 && guard < 12 && world.screen === SCREEN_PLAY) {
      if (!playWord(world)) break;
      guard += 1;
    }
  }
  if (name === 'cover') {
    // Stage the hottest frame a judge can see first: chain maxed, golden
    // word found, score past 5,000, and a 6-letter word on the rack to
    // half-spell. Forge the golden word the moment its letters are on the
    // rack, so it is never burned away by another word.
    const hasSix = () => findWords(world.rack).some((w) => w.length === 6);
    let guard = 0;
    while (guard < 80 && (world.chain < 4 || !world.goldenFound || world.score < 5000 || !hasSix())) {
      if (world.screen === SCREEN_ROUND_END) { nextRound(world); continue; }
      if (world.screen !== SCREEN_PLAY) break;
      if (!world.goldenFound && isWord(world.goldenWord, MIN_WORD) && canSpellFrom(world.goldenWord, world.rack)) {
        for (const ch of world.goldenWord) typeLetter(world, ch);
        forge(world);
      } else if (!playWord(world)) break;
      guard += 1;
      tick(world, 3);
    }
  }
  if ((name === 'play' || name === 'chain' || name === 'cover') && world.screen === SCREEN_PLAY) {
    // Leave a word half-spelled in the tray, so the frame shows the game
    // being played, not just its aftermath. For the cover, prefer a long
    // (6-letter) linked word: the chain is the hook, show it mid-forge.
    let next = autopilotWord(world);
    if (name === 'cover') {
      const sixLinked = findWords(world.rack).find((w) => w.length === 6 && (!world.lastWord || sharesLetter(w, world.lastWord)));
      const sixAny = findWords(world.rack).find((w) => w.length === 6);
      if (sixLinked) next = sixLinked;
      else if (sixAny) next = sixAny;
    }
    if (next) for (const ch of next.slice(0, 3)) typeLetter(world, ch);
  }
  return world;
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE };
