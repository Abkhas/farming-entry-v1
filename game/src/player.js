// The farmer: walking, facing, aiming at a tile and swinging a tool. A swing is a short
// timed animation whose impact lands on the tile the cursor aims at, never behind it.

import { ENERGY_COST, TILE } from './config.js';
import { CROP_BY_ID, isRipe } from './crops.js';
import { spendEnergy } from './daycycle.js';

export const HOTBAR = [
  { kind: 'tool', id: 'hoe', label: 'Hoe' },
  { kind: 'tool', id: 'can', label: 'Watering Can' },
  { kind: 'tool', id: 'sickle', label: 'Sickle' },
  { kind: 'tool', id: 'basket', label: 'Egg Basket' },
  { kind: 'seed', id: 'sunroot' },
  { kind: 'seed', id: 'emberbean' },
  { kind: 'seed', id: 'frostbell' },
  { kind: 'seed', id: 'moonmelon' },
  { kind: 'seed', id: 'honeygourd' },
];

export const SWING_TIME = 0.44;
export const SWING_IMPACT = 0.2;

export function createPlayer(tx, ty) {
  return {
    x: (tx + 0.5) * TILE,
    y: (ty + 0.5) * TILE,
    facing: 'down',
    walk: 0,
    moving: false,
    swing: null,
  };
}

export function slotItem(state) {
  return HOTBAR[state.hotbar] ?? HOTBAR[0];
}

export function aimTile(state) {
  const p = state.player;
  if (state.aim) return { tx: state.aim.tx, ty: state.aim.ty };
  const tx = Math.floor(p.x / TILE);
  const ty = Math.floor(p.y / TILE);
  if (p.facing === 'up') return { tx, ty: ty - 1 };
  if (p.facing === 'down') return { tx, ty: ty + 1 };
  if (p.facing === 'left') return { tx: tx - 1, ty };
  return { tx: tx + 1, ty };
}

export function selectSlot(state, index) {
  if (index < 0 || index >= HOTBAR.length) return;
  state.hotbar = index;
}

export function startSwing(state) {
  const p = state.player;
  if (p.swing || state.phase !== 'play') return;
  const target = aimTile(state);
  p.swing = { t: 0, tool: slotItem(state), tx: target.tx, ty: target.ty, hit: false };
  // Face the aimed tile so the tool lands where the player is looking.
  const dx = target.tx * TILE + TILE / 2 - p.x;
  const dy = target.ty * TILE + TILE / 2 - p.y;
  if (Math.abs(dx) > Math.abs(dy)) p.facing = dx > 0 ? 'right' : 'left';
  else p.facing = dy > 0 ? 'down' : 'up';
}

function toast(state, text) {
  state.toasts.push({ text, life: 2.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

/** Apply the swung tool to its tile. Returns a short label for the floating text. */
export function applyTool(state, tool, tx, ty) {
  const plot = state.world.byKey.get(`${tx},${ty}`);

  if (tool.kind === 'seed') {
    if (!plot) return null;
    if (!plot.tilled) return 'Till first';
    if (plot.crop && !plot.crop.dead) return null;
    const have = state.inventory.seeds[tool.id] ?? 0;
    if (have <= 0) return 'No seeds';
    if (state.energy < ENERGY_COST.plant) return 'Too tired';
    plot.crop = { kind: tool.id, grow: 0, watered: false, dead: false };
    state.inventory.seeds[tool.id] = have - 1;
    spendEnergy(state, ENERGY_COST.plant);
    state.effects.push({ type: 'seed', tx, ty, life: 0.5 });
    return `Planted ${CROP_BY_ID[tool.id].name}`;
  }

  if (tool.id === 'hoe') {
    if (!plot) return null;
    if (state.energy < ENERGY_COST.till) return 'Too tired';
    if (plot.crop?.dead) {
      plot.crop = null;
      spendEnergy(state, ENERGY_COST.clear);
      return 'Cleared';
    }
    if (!plot.tilled) {
      plot.tilled = true;
      spendEnergy(state, ENERGY_COST.till);
      state.effects.push({ type: 'dust', tx, ty, life: 0.5 });
      return 'Tilled';
    }
    return null;
  }

  if (tool.id === 'can') {
    if (!plot?.crop || plot.crop.dead) return null;
    if (plot.crop.watered) return 'Already wet';
    if (state.energy < ENERGY_COST.water) return 'Too tired';
    const reach = state.upgrades.copperCan ? [-1, 0, 1] : [0];
    let watered = 0;
    for (const dx of reach) {
      const p = state.world.byKey.get(`${tx + dx},${ty}`);
      if (!p?.crop || p.crop.dead || p.crop.watered) continue;
      p.crop.watered = true;
      watered += 1;
      state.effects.push({ type: 'water', tx: tx + dx, ty, life: 0.6 });
    }
    if (watered === 0) return null;
    spendEnergy(state, ENERGY_COST.water);
    state.ledger.watered += watered;
    return watered > 1 ? `Watered ${watered}` : 'Watered';
  }

  if (tool.id === 'sickle') {
    if (!plot?.crop) return null;
    if (state.energy < ENERGY_COST.harvest) return 'Too tired';
    if (plot.crop.dead) {
      plot.crop = null;
      spendEnergy(state, ENERGY_COST.clear);
      return 'Cleared';
    }
    if (!isRipe(plot.crop)) return 'Not ready';
    const kind = plot.crop.kind;
    state.inventory.produce[kind] = (state.inventory.produce[kind] ?? 0) + 1;
    plot.crop = null;
    spendEnergy(state, ENERGY_COST.harvest);
    state.ledger.harvested += 1;
    state.effects.push({ type: 'harvest', tx, ty, life: 0.7, color: CROP_BY_ID[kind].color });
    return `+1 ${CROP_BY_ID[kind].name}`;
  }

  if (tool.id === 'basket') {
    if (state.animals.eggs <= 0) return null;
    const n = state.animals.eggs;
    state.animals.eggs = 0;
    state.ledger.eggs += n;
    state.inventory.eggsHeld = (state.inventory.eggsHeld ?? 0) + n;
    state.effects.push({ type: 'eggs', tx, ty, life: 0.8 });
    return `+${n} eggs`;
  }

  return null;
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (state.phase !== 'play' || state.panel) {
    p.moving = false;
    return;
  }

  let dx = 0;
  let dy = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) dx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) dx += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) dy -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) dy += 1;
  const moving = dx !== 0 || dy !== 0;
  p.moving = moving;
  if (moving && !p.swing) {
    const len = Math.hypot(dx, dy) || 1;
    const speed = 168;
    p.x += (dx / len) * speed * dt;
    p.y += (dy / len) * speed * dt;
    p.walk += dt * 9;
    if (Math.abs(dx) > Math.abs(dy)) p.facing = dx > 0 ? 'right' : 'left';
    else p.facing = dy > 0 ? 'down' : 'up';
  }
  p.x = Math.max(TILE, Math.min(55 * TILE, p.x));
  p.y = Math.max(TILE, Math.min(34 * TILE, p.y));

  if (p.swing) {
    p.swing.t += dt;
    if (!p.swing.hit && p.swing.t >= SWING_IMPACT) {
      p.swing.hit = true;
      const label = applyTool(state, p.swing.tool, p.swing.tx, p.swing.ty);
      if (label === 'Too tired') toast(state, 'Too tired — sleep to recover');
      else if (label === 'No seeds') toast(state, 'Out of that seed');
      else if (label === 'Till first') toast(state, 'Till the soil first');
      else if (label) state.floaters.push({ tx: p.swing.tx, ty: p.swing.ty, text: label, life: 1.1 });
    }
    if (p.swing.t >= SWING_TIME) p.swing = null;
  }

  for (const f of state.floaters) f.life -= dt;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const e of state.effects) e.life -= dt;
  state.effects = state.effects.filter((e) => e.life > 0);
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);
}
