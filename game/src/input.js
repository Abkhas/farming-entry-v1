// Keyboard and mouse wiring. Keys move the farmer, pick hotbar slots, open the shop,
// calendar, coop and upgrade panels, and run the sleep transition.

import { TILE, VIEW } from './config.js';
import { closeDay, sleep } from './daycycle.js';
import { buySeed, buyUpgrade, feedHens, sellAll, UPGRADES } from './economy.js';
import { HOTBAR, selectSlot, startSwing } from './player.js';
import { cameraView } from './render.js';

const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

export function createInput() {
  return { keys: new Set(), mouse: { x: VIEW.w / 2, y: VIEW.h / 2 }, over: false };
}

function screenToWorld(cam, sx, sy) {
  const v = cameraView(cam);
  const wx = (sx - VIEW.w / 2) / v.zoom + VIEW.w / 2 + v.x;
  const wy = (sy - VIEW.h / 2) / v.zoom + VIEW.h / 2 + v.y;
  return { tx: Math.floor(wx / TILE), ty: Math.floor(wy / TILE) };
}

function toggle(state, panel) {
  if (state.phase === 'summary') return;
  state.panel = state.panel === panel ? null : panel;
}

export function handleKey(state, key) {
  if (key === 'escape') {
    state.panel = null;
    return;
  }
  if (state.phase === 'summary') {
    if (key === 'e' || key === 'enter' || key === ' ') {
      sleep(state);
      state.panel = null;
    }
    return;
  }
  if (key >= '1' && key <= '9') {
    selectSlot(state, Number(key) - 1);
    return;
  }
  if (key === 'e') {
    closeDay(state);
    state.panel = 'summary';
    return;
  }
  if (key === 'b') return toggle(state, 'shop');
  if (key === 'tab') {
    state.panel = state.panel === 'plan' ? null : 'plan';
    return;
  }
  if (key === 'c') return toggle(state, 'coop');
  if (key === 'u') return toggle(state, 'upgrades');
  if (key === 'f') {
    if (!feedHens(state)) state.toasts.push({ text: 'Not enough coins to feed', life: 2 });
    return;
  }
  if (key === 'r') {
    const total = sellAll(state);
    state.toasts.push({ text: total > 0 ? `Sold for ${total}g` : 'Nothing to sell', life: 2 });
    return;
  }
  if (key === ' ' || key === 'enter') {
    if (state.panel === 'shop') {
      buySeed(state, HOTBAR[state.shopCursor]?.id ?? 'sunroot', 1);
      return;
    }
    if (state.panel === 'upgrades') {
      const up = UPGRADES[state.shopCursor];
      if (up) buyUpgrade(state, up.id);
      return;
    }
    if (!state.panel) startSwing(state);
  }
}

export function attachInput(canvas, state, input) {
  const onKeyDown = (e) => {
    const key = e.key.toLowerCase();
    if (MOVE_KEYS.has(key) || key === ' ' || key === 'tab') e.preventDefault();
    input.keys.add(key);
    if (e.repeat) return;
    if (state.panel === 'shop' && (key === 'arrowup' || key === 'w')) {
      state.shopCursor = (state.shopCursor + 4) % 5;
      return;
    }
    if (state.panel === 'shop' && (key === 'arrowdown' || key === 's')) {
      state.shopCursor = (state.shopCursor + 1) % 5;
      return;
    }
    handleKey(state, key);
  };
  const onKeyUp = (e) => input.keys.delete(e.key.toLowerCase());
  const onBlur = () => input.keys.clear();

  const onMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VIEW.w;
    const sy = ((e.clientY - rect.top) / rect.height) * VIEW.h;
    input.mouse = { x: sx, y: sy };
    input.over = true;
    state.aim = screenToWorld(state.camera, sx, sy);
  };
  const onLeave = () => {
    input.over = false;
    state.aim = null;
  };
  const onClick = (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VIEW.w;
    const sy = ((e.clientY - rect.top) / rect.height) * VIEW.h;
    const slot = 66;
    const gap = 6;
    const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    const x0 = (VIEW.w - total) / 2;
    const y0 = VIEW.h - slot - 18;
    if (sy >= y0 - 10 && sy <= y0 + slot) {
      for (let i = 0; i < HOTBAR.length; i += 1) {
        const x = x0 + i * (slot + gap);
        if (sx >= x && sx <= x + slot) {
          selectSlot(state, i);
          return;
        }
      }
    }
    if (!state.panel && state.phase === 'play') {
      state.aim = screenToWorld(state.camera, sx, sy);
      startSwing(state);
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('mouseleave', onLeave);
  canvas.addEventListener('mousedown', onClick);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
