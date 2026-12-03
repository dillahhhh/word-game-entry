// Screenshot scenes behind ?shot=start|play|chain|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by the
// autopilot (longest word it can spell, preferring one that links the chain),
// so every frame is what a short game really looks like and the same seed
// always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, autopilotWord, createWorld, forge, nextRound, tick, typeLetter } from './world.js';
import { ROUND_SECONDS } from './config.js';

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
 * chain: a hot chain (x4) with the golden word just found. end: game over.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name !== 'play' && name !== 'chain' && name !== 'end') {
    world.screen = SCREEN_TITLE;
    return world;
  }
  world.screen = SCREEN_PLAY;
  const seconds = name === 'end' ? END_SECONDS : name === 'chain' ? CHAIN_SECONDS : PLAY_SECONDS;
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
  if ((name === 'play' || name === 'chain') && world.screen === SCREEN_PLAY) {
    // Leave a word half-spelled in the tray, so the frame shows the game
    // being played, not just its aftermath.
    const next = autopilotWord(world);
    if (next) for (const ch of next.slice(0, 3)) typeLetter(world, ch);
  }
  return world;
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE };
