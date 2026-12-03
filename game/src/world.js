// Letterforge world: the whole game state and its rules, with no DOM in it,
// so the screenshot autopilot can play the real rules forward deterministically.
import {
  CHAIN_MAX, GOLDEN_BONUS, MIN_WORD, RACK_SIZE, ROUND_SECONDS, ROUNDS,
  ROUND_SEEDS, chainMultiplier, wordBasePoints,
} from './config.js';
import { drawLetter, mulberry32, shuffled } from './random.js';
import { LETTER_BAG } from './config.js';
import { canSpellFrom, findWords, isWord } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_OVER = 'over';

export const EVENT_FORGED = 1;
export const EVENT_INVALID = 2;
export const EVENT_GOLDEN = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_OVER = 16;

export function createWorld(seed) {
  const world = {
    seed,
    rand: mulberry32(seed ?? ((Math.random() * 1e9) | 0)),
    screen: SCREEN_TITLE,
    round: 1,
    score: 0,
    roundScore: 0,
    timeLeft: ROUND_SECONDS,
    rack: [],
    selected: [],
    forged: [],
    lastWord: '',
    chain: 0,
    bestChain: 0,
    goldenFound: false,
    goldenCount: 0,
    goldenWord: '',
    message: '',
    messageKind: '',
    wordsForged: 0,
    longestWord: '',
    best: 0,
  };
  startRound(world);
  return world;
}

/** Deal a round's rack from its seed word, shuffled, topped up to RACK_SIZE. */
export function startRound(world) {
  const seed = ROUND_SEEDS[world.round - 1];
  world.goldenWord = seed.golden;
  world.goldenFound = false;
  world.chain = 0;
  world.lastWord = '';
  world.forged = [];
  world.roundScore = 0;
  world.timeLeft = ROUND_SECONDS;
  world.selected = [];
  let letters = [...seed.golden];
  while (letters.length < RACK_SIZE) letters.push(seed.extra || drawLetter(LETTER_BAG, world.rand));
  world.rack = shuffled(letters, world.rand);
  world.screen = SCREEN_PLAY;
  world.message = `Round ${world.round} — theme: ${seed.theme}. Find the GOLDEN WORD!`;
  world.messageKind = 'info';
}

export function currentWord(world) {
  return world.selected.map((i) => world.rack[i]).join('');
}

/** Toggle a rack tile into or out of the word being spelled. */
export function toggleTile(world, index) {
  const at = world.selected.indexOf(index);
  if (at === -1) world.selected.push(index);
  else world.selected.splice(at, 1);
  world.message = '';
}

/** Type a letter: select the first unused rack tile holding it. */
export function typeLetter(world, letter) {
  const upper = letter.toUpperCase();
  for (let i = 0; i < world.rack.length; i += 1) {
    if (world.rack[i] === upper && !world.selected.includes(i)) {
      world.selected.push(i);
      return true;
    }
  }
  return false;
}

/** Do the current word and the last forged word share a letter? That is the link. */
export function sharesLetter(a, b) {
  for (const ch of a) if (b.includes(ch)) return true;
  return false;
}

/**
 * Forge the selected word. Returns an event mask: FORGED, GOLDEN, INVALID.
 * Forged letters burn away and fresh ones drop in; a linked word grows the
 * chain multiplier, an unlinked one cools it back to x1.
 */
export function forge(world) {
  const word = currentWord(world);
  if (word.length < MIN_WORD) {
    world.message = `Too short — forge words of ${MIN_WORD}+ letters.`;
    world.messageKind = 'bad';
    return EVENT_INVALID;
  }
  if (!isWord(word, MIN_WORD) || !canSpellFrom(word, world.rack)) {
    world.message = `"${word}" is not a word the forge knows.`;
    world.messageKind = 'bad';
    return EVENT_INVALID;
  }
  const linked = world.lastWord !== '' && sharesLetter(word, world.lastWord);
  world.chain = linked ? Math.min(world.chain + 1, CHAIN_MAX - 1) : 0;
  world.bestChain = Math.max(world.bestChain, world.chain);
  const mult = chainMultiplier(world.chain);
  let points = wordBasePoints(word) * mult;
  let golden = false;
  if (word === world.goldenWord && !world.goldenFound) {
    golden = true;
    world.goldenFound = true;
    world.goldenCount += 1;
    points += GOLDEN_BONUS;
  }
  world.score += points;
  world.roundScore += points;
  world.wordsForged += 1;
  if (word.length > world.longestWord.length) world.longestWord = word;
  world.forged.unshift({ word, points, mult, golden });
  world.forged = world.forged.slice(0, 8);
  world.lastWord = word;
  // Burn the forged tiles away; fresh letters drop in to refill the rack.
  const used = new Set(world.selected);
  world.rack = world.rack.map((ch, i) => (used.has(i) ? drawLetter(LETTER_BAG, world.rand) : ch));
  world.selected = [];
  world.message = golden
    ? `GOLDEN WORD! ${word} +${points} pts`
    : linked
      ? `${word} forged — CHAIN x${mult}! +${points} pts`
      : `${word} forged! +${points} pts`;
  world.messageKind = golden ? 'gold' : 'good';
  return golden ? EVENT_FORGED | EVENT_GOLDEN : EVENT_FORGED;
}

/** Advance the round clock; ends the round (or the game) when it hits zero. */
export function tick(world, dt) {
  if (world.screen !== SCREEN_PLAY) return 0;
  world.timeLeft -= dt;
  if (world.timeLeft > 0) return 0;
  world.timeLeft = 0;
  if (world.round >= ROUNDS) {
    world.screen = SCREEN_OVER;
    world.best = Math.max(world.best, world.score);
    return EVENT_OVER;
  }
  world.screen = SCREEN_ROUND_END;
  return EVENT_ROUND_END;
}

export function nextRound(world) {
  world.round += 1;
  startRound(world);
}

export function resetGame(world) {
  world.round = 1;
  world.score = 0;
  world.wordsForged = 0;
  world.longestWord = '';
  world.bestChain = 0;
  world.goldenCount = 0;
  startRound(world);
}

/** Best next move for the autopilot: longest word that links the chain if any. */
export function autopilotWord(world) {
  const options = findWords(world.rack);
  if (options.length === 0) return null;
  if (world.lastWord) {
    const linked = options.filter((w) => sharesLetter(w, world.lastWord));
    if (linked.length > 0) return linked[0];
  }
  return options[0];
}
