// Save state: the demo farm every screenshot is taken from, plus a small localStorage
// save so a played session survives a reload. One demo state means all shots agree.

import { CAMERAS, ENERGY_MAX, SEASON_DAYS, START_DAY, START_SEASON } from './config.js';
import { createWorld, plant } from './world.js';
import { createPlayer } from './player.js';

const SAVE_KEY = 'sunhaven.valley.save.v1';

function seedField(world, rect, rows) {
  rows.forEach((row, ry) => {
    row.forEach((cell, rx) => {
      if (!cell) return;
      const [kind, grow, watered] = cell;
      plant(world, rect.x + rx, rect.y + ry, kind, grow, watered);
    });
  });
}

/** The one save state behind all four screenshots: Autumn 12, 14:20, a tended farm. */
export function demoState() {
  const world = createWorld();
  for (const plot of world.plots) plot.tilled = true;

  // Home field: five crops, every growth stage, a few open tilled tiles to work.
  seedField(world, { x: 10, y: 10 }, [
    [['sunroot', 0, true], ['sunroot', 1, true], ['sunroot', 2, true], ['sunroot', 2, false], ['emberbean', 3, false], ['emberbean', 2, true], ['emberbean', 1, true], ['emberbean', 0, true], ['frostbell', 3, false]],
    [['emberbean', 3, false], ['emberbean', 2, true], ['moonmelon', 1, true], ['moonmelon', 2, true], ['moonmelon', 3, false], ['frostbell', 0, true], ['frostbell', 1, true], ['frostbell', 2, false], ['frostbell', 3, false]],
    [['moonmelon', 2, true], ['moonmelon', 3, false], ['honeygourd', 1, true], null, null, ['moonmelon', 3, false], ['moonmelon', 2, true], ['sunroot', 3, false], ['sunroot', 2, true]],
    [['honeygourd', 3, false], ['honeygourd', 2, true], ['honeygourd', 1, true], ['frostbell', 3, false], ['frostbell', 2, true], ['emberbean', 3, false], ['emberbean', 2, true], ['emberbean', 1, true], ['emberbean', 0, true]],
    [['sunroot', 3, false], ['sunroot', 2, true], ['sunroot', 1, true], ['sunroot', 0, true], null, null, ['moonmelon', 1, true], ['moonmelon', 2, true], ['moonmelon', 3, false]],
    [['frostbell', 2, true], ['frostbell', 3, false], ['honeygourd', 3, false], ['honeygourd', 2, true], ['honeygourd', 1, true], ['sunroot', 3, false], ['sunroot', 2, true], null, null],
  ]);

  // South Meadow: the bought 12x12 expansion, planted and fenced.
  const meadowRows = [];
  const kinds = ['honeygourd', 'moonmelon', 'frostbell', 'emberbean', 'sunroot'];
  for (let ry = 0; ry < 12; ry += 1) {
    const row = [];
    for (let rx = 0; rx < 12; rx += 1) {
      if ((rx === 5 && ry === 5) || (rx === 6 && ry === 5) || (rx === 0 && ry === 11)) {
        row.push(null);
        continue;
      }
      const kind = kinds[(rx + ry * 2) % kinds.length];
      const grow = (rx * 3 + ry * 5) % 4;
      row.push([kind, grow, (rx + ry) % 3 !== 0]);
    }
    meadowRows.push(row);
  }
  seedField(world, { x: 36, y: 12 }, meadowRows);

  const player = createPlayer(13, 12);
  player.facing = 'right';

  return {
    world,
    player,
    season: START_SEASON,
    day: START_DAY,
    dayLength: SEASON_DAYS,
    elapsed: 41.5,
    phase: 'play',
    coins: 1240,
    energy: 72,
    maxEnergy: ENERGY_MAX,
    hotbar: 0,
    aim: { tx: 14, ty: 12 },
    animals: { hens: 4, fed: true, eggs: 2 },
    inventory: {
      seeds: { sunroot: 6, emberbean: 3, frostbell: 2, moonmelon: 1, honeygourd: 0 },
      produce: { sunroot: 4, emberbean: 2, frostbell: 1, moonmelon: 1, honeygourd: 0 },
      eggsHeld: 0,
    },
    upgrades: { meadow: true, copperCan: true, nestBox: true, greenhouse: false },
    shop: { stock: { sunroot: 7, emberbean: 5, frostbell: 3, moonmelon: 2, honeygourd: 1 } },
    ledger: { earnings: 186, energySpent: 28, watered: 14, harvested: 6, eggs: 3, spent: 0 },
    summary: null,
    camera: { ...CAMERAS.cover },
    effects: [],
    floaters: [],
    toasts: [],
    panel: null,
    shopCursor: 3,
    clockFrozen: false,
  };
}

export function saveGame(state) {
  try {
    const data = {
      season: state.season,
      day: state.day,
      coins: state.coins,
      energy: state.energy,
      hotbar: state.hotbar,
      animals: state.animals,
      inventory: state.inventory,
      upgrades: state.upgrades,
      shop: state.shop,
      ledger: state.ledger,
      plots: state.world.plots.map((p) => [p.tx, p.ty, p.tilled, p.crop]),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // A browser with storage off simply plays on without a save.
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const state = demoState();
    state.season = data.season;
    state.day = data.day;
    state.coins = data.coins;
    state.energy = data.energy;
    state.hotbar = data.hotbar ?? 0;
    state.animals = data.animals;
    state.inventory = data.inventory;
    state.upgrades = data.upgrades;
    state.shop = data.shop;
    state.ledger = data.ledger;
    for (const [tx, ty, tilled, crop] of data.plots ?? []) {
      const plot = state.world.byKey.get(`${tx},${ty}`);
      if (!plot) continue;
      plot.tilled = tilled;
      plot.crop = crop;
    }
    state.player = createPlayer(13, 12);
    return state;
  } catch {
    return null;
  }
}
