// Boot and frame loop. Loads the demo save, bakes the ground once, then updates the clock,
// the farmer and the camera before drawing the scene and the interface.

import { DAY_SECONDS, VIEW } from './config.js';
import { demoState, loadGame } from './save.js';
import { buildGround, drawScene } from './render.js';
import { drawCropBadges, drawHUD, drawPanel } from './ui.js';
import { updatePlayer } from './player.js';
import { closeDay } from './daycycle.js';
import { attachInput, createInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const state = shot ? demoState() : (loadGame() ?? demoState());
const ground = buildGround(state.world);
const input = createInput();
attachInput(canvas, state, input);
if (shot) applyShot(state, shot);

function followCamera(dt) {
  const targetX = state.player.x - VIEW.w / 2;
  const targetY = state.player.y - VIEW.h / 2;
  const k = Math.min(1, dt * 6);
  state.camera.x += (targetX - state.camera.x) * k;
  state.camera.y += (targetY - state.camera.y) * k;
  state.camera.zoom = 1;
}

let last = performance.now();
let time = 0;

function render() {
  drawScene(ctx, state, ground, time);
  drawCropBadges(ctx, state);
  if (state.phase === 'summary') state.panel = 'summary';
  const modal = state.phase === 'summary' || state.panel === 'plan';
  if (!modal) drawHUD(ctx, state);
  drawPanel(ctx, state);
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!state.frozen) {
    time += dt;
    if (state.phase === 'play') {
      state.elapsed += dt;
      if (state.elapsed >= DAY_SECONDS) {
        state.elapsed = DAY_SECONDS;
        closeDay(state);
        state.panel = 'summary';
      }
      updatePlayer(state, dt, input);
    }
    followCamera(dt);
  }

  render();
  window.requestAnimationFrame(frame);
}

window.requestAnimationFrame(frame);
