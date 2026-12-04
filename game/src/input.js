// Letterforge input: mouse clicks on tiles and buttons, plus keyboard play —
// type letters to pick tiles, Enter to forge, Backspace to undo, Esc to clear.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, forge, nextRound, resetGame, toggleTile, typeLetter, useHint } from './world.js';

export function bindInput(world, els, rerender) {
  els.rack.addEventListener('click', (event) => {
    const button = event.target.closest('[data-tile]');
    if (!button || world.screen !== SCREEN_PLAY) return;
    toggleTile(world, Number(button.dataset.tile));
    rerender();
  });
  els.forge.addEventListener('click', () => {
    if (world.screen !== SCREEN_PLAY) return;
    forge(world);
    rerender();
  });
  els.hint.addEventListener('click', () => {
    if (world.screen !== SCREEN_PLAY) return;
    useHint(world);
    rerender();
  });
  els.clear.addEventListener('click', () => {
    if (world.screen !== SCREEN_PLAY) return;
    world.selected = [];
    world.message = '';
    rerender();
  });
  els.shuffle.addEventListener('click', () => {
    if (world.screen !== SCREEN_PLAY) return;
    const order = [...world.rack.keys()];
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    world.rack = order.map((i) => world.rack[i]);
    world.selected = [];
    rerender();
  });
  document.addEventListener('click', (event) => {
    const start = event.target.closest('#btn-start');
    const next = event.target.closest('#btn-next');
    const again = event.target.closest('#btn-again');
    if (start) {
      world.screen = SCREEN_PLAY;
      world.message = 'Forge your first word!';
      world.messageKind = 'info';
    } else if (next) {
      nextRound(world);
    } else if (again) {
      resetGame(world);
    } else {
      return;
    }
    rerender();
  });
  document.addEventListener('keydown', (event) => {
    if (world.screen === SCREEN_PLAY) {
      if (event.key === 'Enter') {
        forge(world);
      } else if (event.key === 'Backspace') {
        world.selected.pop();
        event.preventDefault();
      } else if (event.key === 'Escape') {
        world.selected = [];
        world.message = '';
      } else if (/^[a-zA-Z]$/.test(event.key)) {
        typeLetter(world, event.key);
      } else {
        return;
      }
      rerender();
      return;
    }
    if (event.key === 'Enter') {
      if (world.screen === SCREEN_ROUND_END) nextRound(world);
      else if (world.screen === SCREEN_OVER) resetGame(world);
      else world.screen = SCREEN_PLAY;
      rerender();
    }
  });
}
