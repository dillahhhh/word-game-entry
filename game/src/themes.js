// Letterforge themes: one theme per round, from the round seed's theme name
// (config.js ROUND_SEEDS). Forging a word from the round's theme list pays
// double (THEME_MULT), on top of the chain multiplier. Every word here is in
// the dictionary (words.js) — a theme word the rack cannot spell simply never
// comes up, so each list is generous on purpose, and each round's golden word
// is itself a theme word: forging it pays double base points plus the +500.
export const THEME_WORDS = {
  Sky: [
    'SKY', 'RAIN', 'BOW', 'SNOW', 'WINS', 'BRAIN', 'NOISE', 'BORN', 'IRON',
    'SUN', 'AIR', 'WIND', 'STAR', 'BIRD', 'SAIL', 'WISE', 'RAINBOWS',
  ],
  Earth: [
    'MOUNT', 'STONE', 'SAND', 'SOIL', 'ROCK', 'LAND', 'TREE', 'LEAF', 'MUD',
    'HILL', 'LAKE', 'MINT', 'NUT', 'SUN', 'ATOM', 'IRON', 'MOUNTAINS',
  ],
  Night: [
    'STAR', 'LIGHT', 'MOON', 'DARK', 'DREAM', 'SLEEP', 'OWL', 'NIGHT', 'GLOW',
    'TRAIL', 'HAIL', 'SALT', 'LAMP', 'GIRL', 'HAIR', 'SHIRT', 'LIST', 'RAIL',
    'SAIL', 'STARLIGHT',
  ],
  Spark: [
    'FIRE', 'WORK', 'SPARK', 'FLAME', 'BURN', 'WIRE', 'ROSE', 'RISE', 'WISE',
    'CROWN', 'FROWN', 'SIRE', 'FORE', 'ROWS', 'FIRS', 'FIREWORKS',
  ],
  Quest: [
    'VENTURE', 'NATURE', 'ADVENT', 'QUEST', 'TURN', 'TRUE', 'TREND', 'DART',
    'NEAR', 'DEAR', 'READ', 'DARE', 'EARN', 'RAVEN', 'DUNE', 'TUNE', 'RAVE',
    'TEAR', 'RATE', 'DATE', 'ADVENTURE',
  ],
};

/** The theme set for a round, as a Set for fast lookup. */
export function themeSet(theme) {
  return new Set(THEME_WORDS[theme] ?? []);
}

/** True when `word` is one of the round's theme words. */
export function isThemeWord(word, theme) {
  return (THEME_WORDS[theme] ?? []).includes(word.toUpperCase());
}
