// Staging for the four screenshots. Every scene starts from the same demo save (Autumn 12,
// 1,240g, 72 energy) and only changes the camera, the open panel and the farmer's pose.

import { CAMERAS, TILE } from './config.js';
import { HOTBAR } from './player.js';
import { closeDay } from './daycycle.js';

function pose(state, tx, ty, swingT) {
  state.player.x = (tx + 0.5) * TILE;
  state.player.y = (ty + 0.5) * TILE;
  state.player.facing = 'right';
  state.aim = { tx: tx + 1, ty };
  state.player.swing = {
    t: swingT,
    tool: HOTBAR[0],
    tx: tx + 1,
    ty,
    hit: true,
  };
}

export function applyShot(state, name) {
  state.frozen = true;
  state.panel = null;
  state.phase = 'play';
  state.player.swing = null;

  if (name === 'cover') {
    state.camera = { ...CAMERAS.cover };
    pose(state, 13, 12, 0.2);
    state.hotbar = 0;
  } else if (name === 'economy') {
    state.camera = { ...CAMERAS.economy };
    state.panel = 'plan';
    state.player.x = 13.5 * TILE;
    state.player.y = 12.5 * TILE;
    state.shopCursor = 3;
  } else if (name === 'loop') {
    state.camera = { ...CAMERAS.loop };
    closeDay(state);
    state.panel = 'summary';
    pose(state, 13, 12, 0.2);
  } else if (name === 'scale') {
    state.camera = { ...CAMERAS.scale };
    state.player.x = 41.5 * TILE;
    state.player.y = 15.5 * TILE;
    state.player.facing = 'down';
    state.aim = null;
  }
}
