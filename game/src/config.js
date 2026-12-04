// Letterforge tuning: rounds, rack, timer, letter values and chain multipliers.
// One clear job: every number the rules use lives here, so balancing is one edit.
export const RACK_SIZE = 9;
export const ROUNDS = 5;
export const ROUND_SECONDS = 75;
export const MIN_WORD = 3;
export const GOLDEN_BONUS = 500;
export const CHAIN_MAX = 5;

// A word from the round's theme list pays double, on top of the chain
// multiplier (themes.js holds the lists, one per round theme).
export const THEME_MULT = 2;

// Hints per round: HINT spells the player's best word for them.
export const HINTS_PER_ROUND = 3;

// Scrabble-style letter values: rare letters pay more when forged.
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2, B: 3, C: 3, M: 3, P: 3, F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5, J: 8, X: 8, Q: 10, Z: 10,
};

// How often each letter drops in as a fresh tile (weights, not probabilities).
export const LETTER_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ';

// One rack per round: the golden word's letters, shuffled, topped up to RACK_SIZE.
export const ROUND_SEEDS = [
  { golden: 'RAINBOWS', theme: 'Sky', extra: 'E' },
  { golden: 'MOUNTAINS', theme: 'Earth', extra: '' },
  { golden: 'STARLIGHT', theme: 'Night', extra: '' },
  { golden: 'FIREWORKS', theme: 'Spark', extra: '' },
  { golden: 'ADVENTURE', theme: 'Quest', extra: '' },
];

// Chain multiplier by link count: 0 links is x1, each linked word in a row adds one.
export function chainMultiplier(links) {
  return Math.min(1 + links, CHAIN_MAX);
}

// Points for a forged word before the chain multiplier.
export function wordBasePoints(word) {
  let sum = 0;
  for (const ch of word) sum += LETTER_VALUES[ch] ?? 1;
  const lengthBonus = word.length >= 7 ? 3 : word.length >= 5 ? 2 : 1;
  return sum * word.length * lengthBonus;
}

// Potion name for a forged word's length, shown as feedback flavour.
export function potionName(length) {
  if (length >= 9) return 'MYTHIC BREW';
  if (length >= 7) return 'GOLDEN ELIXIR';
  if (length >= 5) return 'FINE ELIXIR';
  if (length >= 4) return 'SPARK TONIC';
  return 'EMBER DRAUGHT';
}
