// The farm itself: tilled plots, fixed buildings, fences, trees and the chicken run.
// createWorld lays the map out once; the rest are small queries the other modules use.

import { LAYOUT, TILE } from './config.js';

export const FIELD_A = LAYOUT.fieldA;
export const FIELD_B = LAYOUT.fieldB;

function* rectTiles(rect) {
  for (let ty = rect.y; ty < rect.y + rect.h; ty += 1) {
    for (let tx = rect.x; tx < rect.x + rect.w; tx += 1) yield [tx, ty];
  }
}

function makePlot(tx, ty, field) {
  return { tx, ty, field, crop: null, tilled: true };
}

export function createWorld() {
  const plots = [];
  const byKey = new Map();
  const addField = (rect, field) => {
    for (const [tx, ty] of rectTiles(rect)) {
      const plot = makePlot(tx, ty, field);
      plots.push(plot);
      byKey.set(`${tx},${ty}`, plot);
    }
  };
  addField(FIELD_A, 'home');
  addField(FIELD_B, 'meadow');

  const props = [];
  const prop = (type, tx, ty, extra = {}) => props.push({ type, tx, ty, ...extra });

  // Border woods: a dense ring of trees, thinner along the south for the pond view.
  for (let tx = 0; tx < 56; tx += 2) {
    prop('tree', tx, 0, { size: 1.05, seed: tx });
    prop('tree', tx + 1, 1, { size: 0.85, seed: tx + 7 });
    if (tx < 50) prop('tree', tx, 33, { size: 1.0, seed: tx + 3 });
  }
  for (let ty = 2; ty < 32; ty += 2) {
    prop('tree', 0, ty, { size: 0.95, seed: ty });
    prop('tree', 54, ty, { size: 1.0, seed: ty + 5 });
    if (ty > 12) prop('tree', 53, ty + 1, { size: 0.8, seed: ty + 9 });
  }

  // Buildings.
  prop('house', 3, 3);
  prop('barn', 24, 3);
  prop('coop', 19, 3);

  // Yard and roadside decoration.
  prop('well', 9, 6);
  prop('bench', 4, 12);
  prop('lantern', 17, 8);
  prop('lantern', 31, 8);
  prop('lantern', 41, 10);
  prop('lantern', 8, 8);
  prop('hay', 31, 5);
  prop('hay', 32, 6);
  prop('hay', 31, 7);
  prop('crate', 32, 9);
  prop('crate', 33, 9);
  prop('scarecrow', 14, 11);
  prop('sign', 40, 10, { label: 'SOUTH MEADOW' });
  prop('sign', 12, 9, { label: 'SUNHAVEN' });
  prop('flowerbed', 4, 9, { hue: 0 });
  prop('flowerbed', 6, 9, { hue: 1 });
  prop('flowerbed', 8, 9, { hue: 2 });
  prop('flowerbed', 10, 8, { hue: 3 });
  prop('flowerbed', 20, 11, { hue: 1 });
  prop('flowerbed', 45, 26, { hue: 0 });
  prop('rocks', 10, 20);
  prop('rocks', 5, 16);
  prop('stump', 30, 12);
  prop('stump', 46, 10);
  prop('bush', 2, 12);
  prop('bush', 52, 20);
  prop('bush', 34, 28);
  prop('bush', 18, 26);

  const chickens = [
    { x: 20.6 * TILE, y: 8.4 * TILE, dir: 1, phase: 0.2, tone: 0 },
    { x: 22.1 * TILE, y: 9.1 * TILE, dir: -1, phase: 1.4, tone: 1 },
    { x: 23.6 * TILE, y: 8.2 * TILE, dir: 1, phase: 2.6, tone: 2 },
    { x: 21.4 * TILE, y: 9.6 * TILE, dir: -1, phase: 3.4, tone: 0 },
  ];

  return { plots, byKey, props, chickens };
}

export function plotAt(world, tx, ty) {
  return world.byKey.get(`${tx},${ty}`) ?? null;
}

export function inRect(rect, tx, ty) {
  return tx >= rect.x && tx < rect.x + rect.w && ty >= rect.y && ty < rect.y + rect.h;
}

export function isFieldTile(tx, ty) {
  return inRect(FIELD_A, tx, ty) || inRect(FIELD_B, tx, ty);
}

export function plant(world, tx, ty, kind, grow = 0, watered = false) {
  const plot = plotAt(world, tx, ty);
  if (!plot) return null;
  plot.crop = { kind, grow, watered, dead: false };
  return plot.crop;
}

/** Fence segments for an expanded field: posts and rails around the perimeter. */
export function fenceSegments(rect) {
  const segs = [];
  for (let tx = rect.x - 1; tx <= rect.x + rect.w; tx += 1) {
    segs.push({ tx, ty: rect.y - 1, dir: 'h' });
    segs.push({ tx, ty: rect.y + rect.h, dir: 'h' });
  }
  for (let ty = rect.y; ty < rect.y + rect.h; ty += 1) {
    segs.push({ tx: rect.x - 1, ty, dir: 'v' });
    segs.push({ tx: rect.x + rect.w, ty, dir: 'v' });
  }
  return segs;
}
