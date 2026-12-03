// Letterforge boot: serve game/ and open index.html. With ?shot=start|play|
// chain|end&seed=N the page stages that screenshot scene instead of a fresh
// title screen; without it, a person plays from the title card.
import { buildApp, render } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';
import { SCREEN_PLAY, createWorld, tick } from './world.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '7') || 7;

const world = shot ? stageShot(shot, seed) : createWorld(seed);
const els = buildApp(document.getElementById('app'));
bindInput(world, els, () => render(world));
render(world);

// The round clock only runs while a person is actually playing, never on a
// staged screenshot scene.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!shot && world.screen === SCREEN_PLAY) {
    tick(world, dt);
    render(world);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
