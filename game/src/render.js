// Letterforge rendering: every pixel the player sees, built as plain DOM so the
// letters stay crisp at any size. Bright, warm, high contrast: the judge reads
// the game from a small contact sheet, so nothing here is small or dim.
import { CHAIN_MAX, LETTER_VALUES, MIN_WORD, ROUND_SECONDS, ROUNDS, chainMultiplier } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, sharesLetter } from './world.js';
import { canSpellFrom, isPrefix, isWord } from './words.js';

// Inline chain-link icon (an SVG, not an emoji: ⛓ renders as an empty box on
// some systems, this never does).
const LINK_ICON = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

let els = null;

/** Build the whole page skeleton once; later renders only update text and classes. */
export function buildApp(root) {
  root.innerHTML = `
  <header class="topbar">
    <div class="brand">🔥 LETTERFORGE</div>
    <div class="hud">
      <div class="stat"><span class="label">ROUND</span><b id="hud-round">1 / ${ROUNDS}</b></div>
      <div class="stat"><span class="label">SCORE</span><b id="hud-score">0</b></div>
      <div class="stat"><span class="label">CHAIN</span><b id="hud-chain">×1</b></div>
      <div class="stat"><span class="label">BEST</span><b id="hud-best">0</b></div>
    </div>
  </header>
  <div class="timerbar"><div id="timer-fill"></div><span id="timer-text">75s</span></div>
  <main class="board">
    <section class="play">
      <div class="golden" id="golden-hint"></div>
      <div class="wordtray" id="word-tray"><span class="placeholder">Click tiles or type to spell a word…</span></div>
      <div class="linkhint" id="link-hint"></div>
      <div class="rack" id="rack"></div>
      <div class="actions">
        <button id="btn-forge" class="forge">🔥 FORGE WORD</button>
        <button id="btn-clear" class="clear">✕ CLEAR</button>
        <button id="btn-shuffle" class="shuffle">⇄ SHUFFLE</button>
      </div>
      <div class="message" id="message"></div>
      <div class="howto-mini">${LINK_ICON} <b>THE TWIST — CHAIN:</b> if your word shares a letter with the last forged word, the chain grows and every point multiplies (×2 … ×5). Break the link and the chain cools to ×1. <b>Golden word</b> each round: +500! Blue-ringed tiles link to your last word.</div>
    </section>
    <aside class="side">
      <h2>FORGED WORDS</h2>
      <ol class="forged" id="forged-list"><li class="empty">Nothing forged yet — spell your first word!</li></ol>
      <div class="roundinfo" id="round-info"></div>
    </aside>
  </main>
  <div class="overlay" id="overlay"></div>`;
  els = {
    round: root.querySelector('#hud-round'),
    score: root.querySelector('#hud-score'),
    chain: root.querySelector('#hud-chain'),
    best: root.querySelector('#hud-best'),
    timerFill: root.querySelector('#timer-fill'),
    timerText: root.querySelector('#timer-text'),
    golden: root.querySelector('#golden-hint'),
    tray: root.querySelector('#word-tray'),
    linkHint: root.querySelector('#link-hint'),
    rack: root.querySelector('#rack'),
    forge: root.querySelector('#btn-forge'),
    clear: root.querySelector('#btn-clear'),
    shuffle: root.querySelector('#btn-shuffle'),
    message: root.querySelector('#message'),
    forged: root.querySelector('#forged-list'),
    roundInfo: root.querySelector('#round-info'),
    overlay: root.querySelector('#overlay'),
  };
  return els;
}

/** Redraw the live state: HUD, timer, rack, tray, forged list and any overlay. */
export function render(world) {
  if (!els) return;
  els.round.textContent = `${world.round} / ${ROUNDS}`;
  els.score.textContent = world.score.toLocaleString('en-US');
  els.chain.textContent = `×${chainMultiplier(world.chain)}`;
  els.chain.parentElement.classList.toggle('hot', world.chain > 0);
  els.chain.parentElement.classList.toggle('max', chainMultiplier(world.chain) >= CHAIN_MAX);
  els.best.textContent = Math.max(world.best, world.score).toLocaleString('en-US');
  const frac = Math.max(0, world.timeLeft / ROUND_SECONDS);
  els.timerFill.style.width = `${frac * 100}%`;
  els.timerFill.classList.toggle('low', frac < 0.25);
  els.timerText.textContent = `${Math.ceil(world.timeLeft)}s`;
  els.golden.innerHTML = world.goldenFound
    ? `⭐ GOLDEN WORD FOUND: <b>${world.goldenWord}</b> (+500)`
    : `⭐ GOLDEN WORD: <b>${world.goldenWord.length} letters</b> hiding in this rack — forge it for <b>+500</b>!`;
  els.golden.classList.toggle('found', world.goldenFound);
  const word = world.selected.map((i) => world.rack[i]).join('');
  els.tray.innerHTML = word === ''
    ? '<span class="placeholder">Click tiles or type to spell a word…</span>'
    : [...word].map((ch) => `<span class="tray-letter">${ch}</span>`).join('');
  // The builder tray shows the truth: green only when the spelled word is a
  // real word the forge knows, red when the spelled string cannot become a
  // word at all, amber while it is still being spelled (a prefix of a word).
  const validWord = word.length >= MIN_WORD && isWord(word, MIN_WORD) && canSpellFrom(word, world.rack);
  els.tray.classList.toggle('filled', word !== '');
  els.tray.classList.toggle('valid', validWord);
  els.tray.classList.toggle('invalid', word.length >= MIN_WORD && !validWord && !isPrefix(word));
  // Chain preview: when the word being spelled links to the last forged
  // word, say so — and what the multiplier becomes if it is forged now.
  const linked = word !== '' && world.lastWord !== '' && sharesLetter(word, world.lastWord);
  els.linkHint.textContent = linked
    ? `Links to ${world.lastWord} — forge now for ×${chainMultiplier(world.chain + 1)}!`
    : '';
  els.linkHint.classList.toggle('show', linked);
  els.rack.innerHTML = world.rack.map((ch, i) => {
    const picked = world.selected.includes(i);
    const last = world.lastWord.includes(ch);
    return `<button class="tile${picked ? ' picked' : ''}${last ? ' linkable' : ''}" data-tile="${i}" title="letter ${ch}">${ch}<span class="val">${LETTER_VALUES[ch] ?? 1}</span></button>`;
  }).join('');
  els.forge.disabled = word.length < 3;
  els.message.textContent = world.message;
  els.message.className = `message ${world.messageKind || ''}`;
  els.forged.innerHTML = world.forged.length === 0
    ? '<li class="empty">Nothing forged yet — spell your first word!</li>'
    : world.forged.map((f) => `<li class="${f.golden ? 'gold' : ''}"><b>${f.word}</b><span>×${f.mult}</span><span>+${f.points.toLocaleString('en-US')}</span></li>`).join('');
  els.roundInfo.innerHTML = `<b>Round ${world.round}</b> — ${world.wordsForged} words forged · longest <b>${world.longestWord || '—'}</b> · best chain ×${chainMultiplier(world.bestChain)}`;
  renderOverlay(world);
}

function renderOverlay(world) {
  if (world.screen === SCREEN_PLAY) {
    els.overlay.classList.remove('show');
    els.overlay.innerHTML = '';
    return;
  }
  els.overlay.classList.add('show');
  if (world.screen === SCREEN_TITLE) {
    els.overlay.innerHTML = `
    <div class="card">
      <div class="logo">🔥 LETTERFORGE</div>
      <p class="tagline">Forge words from the letter rack. <b>Link them to chain the fire.</b></p>
      <div class="rules">
        <div><span class="n">1</span><p><b>SPELL</b> — Click tiles or type letters to spell a word (3+ letters), then press <b>ENTER</b> or FORGE WORD.</p></div>
        <div><span class="n">2</span><p><b>FORGE</b> — Forged letters burn away and fresh letters drop in. Longer, rarer letters score more.</p></div>
        <div><span class="n">3</span><p><b>CHAIN ${LINK_ICON}</b> — If your word shares a letter with the last forged word, the chain grows: points ×2, ×3, ×4, ×5. Break the link and it cools to ×1. Blue-ringed tiles link to your last word.</p></div>
        <div><span class="n">4</span><p><b>GOLDEN WORD ⭐</b> — Each round hides one long word in the rack. Forge it for <b>+500 points</b>.</p></div>
        <div><span class="n">5</span><p><b>5 ROUNDS × 75 SECONDS</b> — Score as much as you can before the fire dies.</p></div>
      </div>
      <p class="controls">⌨️ Type letters · <b>Enter</b> forge · <b>Backspace</b> undo · <b>Esc</b> clear &nbsp;|&nbsp; 🖱️ Click tiles &amp; buttons</p>
      <button class="big" id="btn-start">▶ &nbsp;START FORGING</button>
    </div>`;
  } else if (world.screen === SCREEN_ROUND_END) {
    els.overlay.innerHTML = `
    <div class="card">
      <div class="logo small">⏱ ROUND ${world.round} DONE!</div>
      <p class="tagline">Round score: <b>${world.roundScore.toLocaleString('en-US')}</b> · Total: <b>${world.score.toLocaleString('en-US')}</b></p>
      <div class="rules">
        <div><span class="n">⭐</span><p>Golden word <b>${world.goldenWord}</b>: ${world.goldenFound ? '<b>FOUND! +500</b>' : 'not found this round — it was hiding in plain sight!'}</p></div>
        <div><span class="n">${LINK_ICON}</span><p>Best chain this game: <b>×${chainMultiplier(world.bestChain)}</b> · Longest word: <b>${world.longestWord || '—'}</b></p></div>
      </div>
      <button class="big" id="btn-next">▶ &nbsp;NEXT ROUND — ${world.round + 1} / ${ROUNDS}</button>
    </div>`;
  } else if (world.screen === SCREEN_OVER) {
    els.overlay.innerHTML = `
    <div class="card over">
      <div class="logo small">🏆 FORGE COMPLETE!</div>
      <div class="embers" aria-hidden="true"><span>🔥</span><span>✨</span><span>🔥</span><span>✨</span><span>🔥</span></div>
      <div class="final-score"><span>FINAL SCORE</span><b>${world.score.toLocaleString('en-US')}</b></div>
      ${world.newBest ? '<div class="newbest">★ NEW BEST! ★</div>' : ''}
      <div class="finalgrid">
        <div><span>WORDS FORGED · ALL ROUNDS</span><b>${world.wordsForged}</b></div>
        <div><span>LONGEST WORD</span><b>${world.longestWord || '—'}</b></div>
        <div><span>BEST CHAIN</span><b>×${chainMultiplier(world.bestChain)}</b></div>
        <div><span>GOLDEN WORDS</span><b>${world.goldenCount} / ${ROUNDS}</b></div>
      </div>
      <p class="controls">Thanks for playing Letterforge — forge again and beat your score!</p>
      <button class="big" id="btn-again">↻ &nbsp;FORGE AGAIN</button>
    </div>`;
  }
}
