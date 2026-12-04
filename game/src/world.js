// Letterforge world: the whole game state and its rules, with no DOM in it,
// so the screenshot autopilot can play the real rules forward deterministically.
import {
  CHAIN_MAX, GOLDEN_BONUS, HINTS_PER_ROUND, MIN_WORD, RACK_SIZE,
  ROUND_SECONDS, ROUNDS, ROUND_SEEDS, THEME_MULT, chainMultiplier,
  wordBasePoints,
} from './config.js';
import { drawLetter, mulberry32, shuffled } from './random.js';
import { LETTER_BAG } from './config.js';
import { isThemeWord } from './themes.js';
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
    // The golden word's hunt, letter by letter: a letter lights up in the
    // slots the moment a forged word uses it, so the player watches the
    // golden word take shape instead of guessing in the dark.
    goldenLetters: new Set(),
    theme: '',
    themeCount: 0,
    hints: HINTS_PER_ROUND,
    roundWords: 0,
    message: '',
    messageKind: '',
    wordsForged: 0,
    longestWord: '',
    best: 0,
    newBest: false,
  };
  startRound(world);
  return world;
}

const VOWELS = 'AEIOU';
const HIGH_VALUE = new Set(['J', 'Q', 'X', 'Z']);

function countVowels(rack) {
  let n = 0;
  for (const ch of rack) if (VOWELS.includes(ch)) n += 1;
  return n;
}

function countHighValue(rack) {
  let n = 0;
  for (const ch of rack) if (HIGH_VALUE.has(ch)) n += 1;
  return n;
}

/**
 * Draw one fresh tile that keeps the rack fair to play: 3-4 vowels in a
 * 9-tile rack and at most one high-value letter (J/Q/X/Z) at a time. The
 * check is on the count the draw would leave behind: a vowel is refused
 * once the rack already holds 4, a consonant is refused while it holds
 * fewer than 3. Seeded through world.rand, so a screenshot seed still
 * deals the same racks.
 */
function drawFairLetter(world, rack) {
  const vowels = countVowels(rack);
  const high = countHighValue(rack);
  for (let tries = 0; tries < 12; tries += 1) {
    const ch = drawLetter(LETTER_BAG, world.rand);
    if (high > 0 && HIGH_VALUE.has(ch)) continue;
    if (vowels < 3 && !VOWELS.includes(ch)) continue;
    if (vowels >= 4 && VOWELS.includes(ch)) continue;
    return ch;
  }
  if (vowels < 3) return 'AEIOU'[Math.floor(world.rand() * 5)];
  if (vowels >= 4) return 'BCDFGHKLMNPRSTWY'[Math.floor(world.rand() * 16)];
  return drawLetter(LETTER_BAG, world.rand);
}

/** Deal a round's rack from its seed word, shuffled, topped up to RACK_SIZE. */
export function startRound(world) {
  const seed = ROUND_SEEDS[world.round - 1];
  world.goldenWord = seed.golden;
  world.goldenFound = false;
  world.goldenLetters = new Set();
  world.theme = seed.theme;
  world.themeCount = world.themeCount ?? 0;
  world.hints = HINTS_PER_ROUND;
  world.roundWords = 0;
  world.chain = 0;
  world.lastWord = '';
  world.forged = [];
  world.roundScore = 0;
  world.timeLeft = ROUND_SECONDS;
  world.selected = [];
  let letters = [...seed.golden];
  while (letters.length < RACK_SIZE) letters.push(seed.extra || drawFairLetter(world, letters));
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
  const theme = isThemeWord(word, world.theme);
  let points = wordBasePoints(word) * mult * (theme ? THEME_MULT : 1);
  let golden = false;
  if (word === world.goldenWord && !world.goldenFound) {
    golden = true;
    world.goldenFound = true;
    world.goldenCount += 1;
    points += GOLDEN_BONUS;
  }
  // Every letter of the forged word that belongs to the golden word lights
  // up one of its slots, so the hunt is visible even before it is found.
  for (const ch of word) if (world.goldenWord.includes(ch)) world.goldenLetters.add(ch);
  if (theme) world.themeCount += 1;
  world.roundWords += 1;
  world.score += points;
  world.roundScore += points;
  world.wordsForged += 1;
  if (word.length > world.longestWord.length) world.longestWord = word;
  world.forged.unshift({ word, points, mult, golden, theme });
  world.forged = world.forged.slice(0, 8);
  world.lastWord = word;
  // Burn the forged tiles away; fresh letters drop in to refill the rack,
  // each drawn fair against the tiles that stay, so the rack never turns
  // vowel-starved or stacked with rare letters.
  const used = new Set(world.selected);
  const kept = world.rack.filter((_, i) => !used.has(i));
  const fresh = [];
  for (let k = 0; k < used.size; k += 1) fresh.push(drawFairLetter(world, [...kept, ...fresh]));
  let fi = 0;
  world.rack = world.rack.map((ch, i) => (used.has(i) ? fresh[fi++] : ch));
  world.selected = [];
  const chainPart = linked ? ` — CHAIN ×${mult}` : '';
  const themePart = theme ? ` — THEME ×${THEME_MULT}` : '';
  world.message = golden
    ? `GOLDEN WORD! ${word} +${points} pts`
    : theme
      ? `${word} forged${chainPart}${themePart}! +${points} pts`
      : linked
        ? `${word} forged — CHAIN ×${mult}! +${points} pts`
        : `${word} forged! +${points} pts`;
  world.messageKind = golden ? 'gold' : 'good';
  return golden ? EVENT_FORGED | EVENT_GOLDEN : EVENT_FORGED;
}

/**
 * What the word being spelled would score if forged now — base points, the
 * chain multiplier it would land on, and whether it is a theme word. Null
 * when the spelled string is not a forgeable word: the tray and the FORGE
 * button show this live, so the player always knows what a word is worth
 * before spending it.
 */
export function previewPoints(world, word) {
  if (word.length < MIN_WORD || !isWord(word, MIN_WORD) || !canSpellFrom(word, world.rack)) return null;
  const linked = world.lastWord !== '' && sharesLetter(word, world.lastWord);
  const mult = chainMultiplier(linked ? world.chain + 1 : 0);
  const theme = isThemeWord(word, world.theme);
  const base = wordBasePoints(word);
  return { base, mult, theme, total: base * mult * (theme ? THEME_MULT : 1) };
}

/**
 * Spend one hint: spell the player's best next word for them (the autopilot's
 * pick, a linked word when one exists) by selecting its tiles, and leave the
 * forging to the player. Returns the hinted word, or null when no hint is
 * left or no word can be spelled from the rack.
 */
export function useHint(world) {
  if (world.hints <= 0) return null;
  const word = autopilotWord(world);
  if (!word) return null;
  world.hints -= 1;
  world.selected = [];
  for (const ch of word) typeLetter(world, ch);
  world.message = `HINT: ${word} is on the rack — forge it, or clear and find your own!`;
  world.messageKind = 'info';
  return word;
}

/** Advance the round clock; ends the round (or the game) when it hits zero. */
export function tick(world, dt) {
  if (world.screen !== SCREEN_PLAY) return 0;
  world.timeLeft -= dt;
  if (world.timeLeft > 0) return 0;
  world.timeLeft = 0;
  if (world.round >= ROUNDS) {
    world.screen = SCREEN_OVER;
    world.newBest = world.score > world.best;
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
  world.themeCount = 0;
  world.newBest = false;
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
