// All painting. The static ground (grass, paths, pond, tilled soil) is baked once into an
// offscreen canvas; everything that moves is drawn per frame in depth order.

import { PALETTE, TILE, VIEW } from './config.js';
import { FIELD_B, fenceSegments } from './world.js';
import { drawCrop } from './crops.js';
import { clockMinutes } from './daycycle.js';
import { SWING_TIME, aimTile, slotItem } from './player.js';

const WORLD_W = 56 * TILE;
const WORLD_H = 36 * TILE;

function hash(x, y, s = 0) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function shadow(ctx, x, y, rx, ry, alpha = 0.18) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(40,30,20,${alpha})`;
  ctx.fill();
}

// ---------------------------------------------------------------- ground bake

function paintGrass(g) {
  const grad = g.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, '#8ab84e');
  grad.addColorStop(0.45, '#86b449');
  grad.addColorStop(1, '#79a841');
  g.fillStyle = grad;
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  // Broad mottling so the lawn is not a flat green.
  for (let i = 0; i < 420; i += 1) {
    const x = hash(i, 1, 1) * WORLD_W;
    const y = hash(i, 2, 1) * WORLD_H;
    const r = 26 + hash(i, 3, 1) * 70;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.62, hash(i, 4, 1) * 3, 0, Math.PI * 2);
    g.fillStyle = hash(i, 5, 1) > 0.5 ? 'rgba(120,160,62,0.20)' : 'rgba(160,196,96,0.18)';
    g.fill();
  }

  // Grass tufts and tiny flowers.
  for (let i = 0; i < 2400; i += 1) {
    const x = hash(i, 6, 2) * WORLD_W;
    const y = hash(i, 7, 2) * WORLD_H;
    const h = 3 + hash(i, 8, 2) * 4;
    g.strokeStyle = hash(i, 9, 2) > 0.5 ? 'rgba(78,120,44,0.55)' : 'rgba(150,186,88,0.55)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (hash(i, 10, 2) - 0.5) * 3, y - h);
    g.stroke();
  }
  for (let i = 0; i < 260; i += 1) {
    const x = hash(i, 11, 3) * WORLD_W;
    const y = hash(i, 12, 3) * WORLD_H;
    const warm = hash(i, 13, 3) > 0.55;
    g.fillStyle = warm ? '#f2e08a' : '#f6f2e2';
    g.beginPath();
    g.arc(x, y, 1.5, 0, Math.PI * 2);
    g.fill();
  }
}

function paintPath(g, tx, ty) {
  const x = tx * TILE;
  const y = ty * TILE;
  const j = hash(tx, ty, 5);
  g.fillStyle = j > 0.5 ? '#c9a97a' : '#c3a273';
  g.fillRect(x, y, TILE, TILE);
  g.fillStyle = 'rgba(255,240,210,0.16)';
  g.fillRect(x + 2, y + 2, TILE - 4, 2);
  for (let i = 0; i < 5; i += 1) {
    const sx = x + 3 + hash(tx, ty + i, 6) * (TILE - 6);
    const sy = y + 3 + hash(tx + i, ty, 7) * (TILE - 6);
    g.fillStyle = hash(tx + i, ty + i, 8) > 0.5 ? 'rgba(150,118,78,0.5)' : 'rgba(240,222,190,0.45)';
    g.beginPath();
    g.ellipse(sx, sy, 1.6, 1.2, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function paintPond(g, rect) {
  const x = rect.x * TILE;
  const y = rect.y * TILE;
  const w = rect.w * TILE;
  const h = rect.h * TILE;
  g.fillStyle = '#cdbb8a';
  roundRect(g, x - 6, y - 6, w + 12, h + 12, 30);
  g.fill();
  const grad = g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#4f9ec4');
  grad.addColorStop(0.55, '#3d86b4');
  grad.addColorStop(1, '#2f6f9c');
  g.fillStyle = grad;
  roundRect(g, x, y, w, h, 26);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2;
  roundRect(g, x + 5, y + 5, w - 10, h - 10, 22);
  g.stroke();
  for (let i = 0; i < 5; i += 1) {
    const lx = x + 24 + hash(i, 20, 9) * (w - 48);
    const ly = y + 20 + hash(i, 21, 9) * (h - 40);
    g.fillStyle = '#4f8f3c';
    g.beginPath();
    g.ellipse(lx, ly, 9, 6, hash(i, 22, 9), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2d6e0';
    g.beginPath();
    g.arc(lx + 2, ly - 1, 2, 0, Math.PI * 2);
    g.fill();
  }
  // Reeds along the bank.
  for (let i = 0; i < 22; i += 1) {
    const side = i % 2 === 0;
    const rx = side ? x + 4 + hash(i, 23, 9) * 12 : x + w - 16 + hash(i, 24, 9) * 12;
    const ry = y + 10 + hash(i, 25, 9) * (h - 20);
    g.strokeStyle = '#5d8a3a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(rx, ry + 8);
    g.quadraticCurveTo(rx + 3, ry, rx + 1, ry - 10);
    g.stroke();
  }
}

function paintSoil(g, plot) {
  const x = plot.tx * TILE;
  const y = plot.ty * TILE;
  g.fillStyle = plot.tilled ? '#6f4a30' : '#7d5a3c';
  g.fillRect(x, y, TILE, TILE);
  if (plot.tilled) {
    for (let i = 0; i < 4; i += 1) {
      g.fillStyle = i % 2 === 0 ? 'rgba(58,36,22,0.45)' : 'rgba(140,100,66,0.35)';
      g.fillRect(x + 2, y + 4 + i * 9, TILE - 4, 3);
    }
    g.fillStyle = 'rgba(255,220,170,0.10)';
    g.fillRect(x + 2, y + 2, TILE - 4, 2);
  } else {
    for (let i = 0; i < 6; i += 1) {
      g.fillStyle = 'rgba(90,120,50,0.5)';
      g.beginPath();
      g.arc(x + 4 + hash(plot.tx, plot.ty + i, 11) * (TILE - 8), y + 4 + hash(plot.tx + i, plot.ty, 12) * (TILE - 8), 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = 'rgba(52,32,20,0.35)';
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
}

export function buildGround(world) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const g = canvas.getContext('2d');

  paintGrass(g);

  // Dirt apron around the worked fields.
  const apron = (rect, pad) => {
    g.fillStyle = '#a98a5c';
    roundRect(g, (rect.x - pad) * TILE, (rect.y - pad) * TILE, (rect.w + pad * 2) * TILE, (rect.h + pad * 2) * TILE, 14);
    g.fill();
    g.fillStyle = 'rgba(255,235,200,0.12)';
    roundRect(g, (rect.x - pad) * TILE + 3, (rect.y - pad) * TILE + 3, (rect.w + pad * 2) * TILE - 6, (rect.h + pad * 2) * TILE - 6, 12);
    g.fill();
  };
  apron({ x: 10, y: 10, w: 9, h: 6 }, 0.55);
  apron({ x: 36, y: 12, w: 12, h: 12 }, 0.55);

  // Main lane and its branches.
  for (let tx = 1; tx <= 51; tx += 1) {
    paintPath(g, tx, 8);
    paintPath(g, tx, 9);
  }
  for (let ty = 7; ty <= 9; ty += 1) paintPath(g, 6, ty);
  for (let ty = 7; ty <= 9; ty += 1) paintPath(g, 21, ty);
  for (let ty = 10; ty <= 11; ty += 1) paintPath(g, 41, ty);
  for (let ty = 6; ty <= 7; ty += 1) paintPath(g, 27, ty);

  paintPond(g, { x: 4, y: 18, w: 6, h: 4 });

  for (const plot of world.plots) paintSoil(g, plot);

  return canvas;
}

// ---------------------------------------------------------------- props

function drawTree(ctx, x, y, size, seed) {
  const s = size;
  shadow(ctx, x + 4, y + 2, 26 * s, 10 * s, 0.2);
  ctx.fillStyle = '#6b4a2c';
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y + 2);
  ctx.lineTo(x - 3 * s, y - 22 * s);
  ctx.lineTo(x + 3 * s, y - 22 * s);
  ctx.lineTo(x + 5 * s, y + 2);
  ctx.closePath();
  ctx.fill();
  const blobs = [
    [0, -40, 24],
    [-16, -30, 17],
    [16, -30, 17],
    [-8, -52, 15],
    [9, -50, 14],
  ];
  for (let i = 0; i < blobs.length; i += 1) {
    const [bx, by, br] = blobs[i];
    ctx.beginPath();
    ctx.arc(x + bx * s, y + by * s, br * s, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#3f7d34' : '#4a8c3a';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x - 8 * s, y - 46 * s, 12 * s, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(150,200,110,0.55)';
  ctx.fill();
  if (seed % 3 === 0) {
    ctx.fillStyle = '#e8b84a';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x + (i - 1) * 10 * s, y - 34 * s + (i % 2) * 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHouse(ctx, x, y, w, h) {
  shadow(ctx, x + w / 2 + 6, y + h + 2, w * 0.54, 14, 0.24);

  // Front wall with timber framing and a porch step.
  ctx.fillStyle = '#f6e8ca';
  roundRect(ctx, x + 10, y + 88, w - 20, h - 88, 6);
  ctx.fill();
  ctx.fillStyle = '#e8d3aa';
  ctx.fillRect(x + 10, y + h - 16, w - 20, 16);
  ctx.strokeStyle = '#cfa878';
  ctx.lineWidth = 3;
  for (const px of [x + 22, x + w - 22]) {
    ctx.beginPath();
    ctx.moveTo(px, y + 92);
    ctx.lineTo(px, y + h - 16);
    ctx.stroke();
  }

  // Door with a little awning.
  ctx.fillStyle = '#8a5a34';
  roundRect(ctx, x + w / 2 - 20, y + h - 58, 40, 58, 5);
  ctx.fill();
  ctx.fillStyle = '#6f4526';
  roundRect(ctx, x + w / 2 - 14, y + h - 52, 28, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#f0c46a';
  ctx.beginPath();
  ctx.arc(x + w / 2 + 12, y + h - 28, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9553f';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 30, y + h - 58);
  ctx.lineTo(x + w / 2 + 30, y + h - 58);
  ctx.lineTo(x + w / 2 + 24, y + h - 70);
  ctx.lineTo(x + w / 2 - 24, y + h - 70);
  ctx.closePath();
  ctx.fill();

  // Windows: shutters, muntins, flower boxes.
  for (const wx of [x + 30, x + w - 70]) {
    ctx.fillStyle = '#e4c89a';
    roundRect(ctx, wx - 6, y + h - 60, 52, 40, 4);
    ctx.fill();
    ctx.fillStyle = '#8ec6d8';
    roundRect(ctx, wx, y + h - 56, 40, 32, 3);
    ctx.fill();
    ctx.strokeStyle = '#fdf6e6';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, y + h - 56, 40, 32);
    ctx.beginPath();
    ctx.moveTo(wx + 20, y + h - 56);
    ctx.lineTo(wx + 20, y + h - 24);
    ctx.moveTo(wx, y + h - 40);
    ctx.lineTo(wx + 40, y + h - 40);
    ctx.stroke();
    ctx.fillStyle = '#a9552f';
    roundRect(ctx, wx - 4, y + h - 26, 48, 10, 3);
    ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = ['#f2a05a', '#e8735c', '#f4c85a', '#e8735c'][i];
      ctx.beginPath();
      ctx.arc(wx + 2 + i * 12, y + h - 28, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Roof: two slopes split by a ridge, with shingles and a dormer.
  const ry = y + 4;
  const ridge = y + 46;
  ctx.fillStyle = '#d98a5e';
  roundRect(ctx, x - 10, ry, w + 20, ridge - ry + 4, 8);
  ctx.fill();
  ctx.fillStyle = '#c46f45';
  roundRect(ctx, x - 12, ridge, w + 24, y + 96 - ridge, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,220,180,0.25)';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(x - 8, ry + 8 + i * 12, w + 16, 3);
  ctx.fillStyle = 'rgba(90,40,20,0.18)';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(x - 10, ridge + 8 + i * 12, w + 20, 3);
  ctx.fillStyle = '#eaa877';
  roundRect(ctx, x - 14, ridge - 4, w + 28, 9, 4);
  ctx.fill();
  // Dormer.
  ctx.fillStyle = '#b9553f';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 26, ridge + 10);
  ctx.lineTo(x + w / 2, ridge - 6);
  ctx.lineTo(x + w / 2 + 26, ridge + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8ec6d8';
  roundRect(ctx, x + w / 2 - 14, ridge + 8, 28, 18, 3);
  ctx.fill();
  ctx.strokeStyle = '#fdf6e6';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x + w / 2 - 14, ridge + 8, 28, 18);

  // Chimney with smoke.
  ctx.fillStyle = '#a08a76';
  ctx.fillRect(x + w - 62, ry - 18, 26, 34);
  ctx.fillStyle = '#8a7360';
  ctx.fillRect(x + w - 66, ry - 22, 34, 8);
  ctx.fillStyle = 'rgba(245,240,230,0.5)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(x + w - 49 + i * 7, ry - 34 - i * 12, 7 + i * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBarn(ctx, x, y, w, h) {
  shadow(ctx, x + w / 2 + 6, y + h + 2, w * 0.54, 15, 0.22);
  ctx.fillStyle = '#c25a44';
  roundRect(ctx, x, y + 26, w, h - 26, 8);
  ctx.fill();
  ctx.fillStyle = '#d06a52';
  roundRect(ctx, x - 8, y + 4, w + 16, 56, 10);
  ctx.fill();
  ctx.fillStyle = '#b04c38';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(x - 8, y + 16 + i * 16, w + 16, 3);
  // Big door with the white X.
  ctx.fillStyle = '#8f3b2a';
  roundRect(ctx, x + w / 2 - 40, y + 62, 80, h - 74, 6);
  ctx.fill();
  ctx.strokeStyle = '#f6ead2';
  ctx.lineWidth = 5;
  ctx.strokeRect(x + w / 2 - 40, y + 62, 80, h - 74);
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 40, y + 62);
  ctx.lineTo(x + w / 2 + 40, y + h - 12);
  ctx.moveTo(x + w / 2 + 40, y + 62);
  ctx.lineTo(x + w / 2 - 40, y + h - 12);
  ctx.stroke();
  // Loft window.
  ctx.fillStyle = '#f6ead2';
  roundRect(ctx, x + w / 2 - 16, y + 16, 32, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#7a3a28';
  roundRect(ctx, x + w / 2 - 12, y + 20, 24, 18, 3);
  ctx.fill();
  // Weather vane.
  ctx.strokeStyle = '#5a4a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 4);
  ctx.lineTo(x + w / 2, y - 16);
  ctx.stroke();
  ctx.fillStyle = '#e8c05a';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - 18);
  ctx.lineTo(x + w / 2 + 14, y - 12);
  ctx.lineTo(x + w / 2, y - 6);
  ctx.closePath();
  ctx.fill();
}

function drawCoop(ctx, x, y, w, h) {
  shadow(ctx, x + w / 2 + 4, y + h, w * 0.5, 10, 0.2);
  ctx.fillStyle = '#e0b872';
  roundRect(ctx, x + 6, y + 30, w - 12, h - 30, 6);
  ctx.fill();
  ctx.fillStyle = '#c99a52';
  ctx.fillRect(x + 6, y + h - 10, w - 12, 10);
  ctx.fillStyle = '#b9553f';
  roundRect(ctx, x, y + 12, w, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#a5462f';
  for (let i = 0; i < 2; i += 1) ctx.fillRect(x, y + 24 + i * 14, w, 3);
  // Pop hole and ramp.
  ctx.fillStyle = '#5c3a22';
  roundRect(ctx, x + w / 2 - 14, y + 56, 28, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#a9773f';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 16, y + 82);
  ctx.lineTo(x + w / 2 + 16, y + 82);
  ctx.lineTo(x + w / 2 + 22, y + h + 6);
  ctx.lineTo(x + w / 2 - 22, y + h + 6);
  ctx.closePath();
  ctx.fill();
  // Nest box.
  ctx.fillStyle = '#d9a85e';
  roundRect(ctx, x + w - 26, y + 66, 22, 18, 3);
  ctx.fill();
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.arc(x + w - 15, y + 76, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawWell(ctx, x, y) {
  shadow(ctx, x + 2, y + 6, 26, 9, 0.2);
  ctx.fillStyle = '#9a9184';
  ctx.beginPath();
  ctx.ellipse(x, y, 24, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d7568';
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f5f7a';
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 4);
  ctx.lineTo(x - 20, y - 34);
  ctx.moveTo(x + 20, y - 4);
  ctx.lineTo(x + 20, y - 34);
  ctx.stroke();
  ctx.fillStyle = '#b9553f';
  ctx.beginPath();
  ctx.moveTo(x - 28, y - 34);
  ctx.lineTo(x, y - 50);
  ctx.lineTo(x + 28, y - 34);
  ctx.closePath();
  ctx.fill();
}

function drawBench(ctx, x, y) {
  shadow(ctx, x, y + 8, 22, 6, 0.18);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x - 22, y - 4, 44, 7);
  ctx.fillRect(x - 20, y - 16, 40, 6);
  ctx.fillStyle = '#6f4526';
  ctx.fillRect(x - 18, y + 3, 5, 10);
  ctx.fillRect(x + 13, y + 3, 5, 10);
}

function drawLantern(ctx, x, y, time) {
  shadow(ctx, x, y + 2, 8, 4, 0.2);
  ctx.fillStyle = '#5a4a3a';
  ctx.fillRect(x - 2, y - 34, 4, 36);
  ctx.fillStyle = '#3f342a';
  ctx.fillRect(x - 7, y - 40, 14, 4);
  const glow = ctx.createRadialGradient(x, y - 30, 2, x, y - 30, 34);
  glow.addColorStop(0, 'rgba(255,214,130,0.55)');
  glow.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 30, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  roundRect(ctx, x - 6, y - 36, 12, 12, 3);
  ctx.fill();
  ctx.strokeStyle = '#5a4a3a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawHay(ctx, x, y) {
  shadow(ctx, x, y + 6, 18, 6, 0.18);
  ctx.fillStyle = '#d9b45e';
  roundRect(ctx, x - 17, y - 20, 34, 26, 6);
  ctx.fill();
  ctx.strokeStyle = '#b8923f';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 15 + i * 8);
    ctx.lineTo(x + 15, y - 15 + i * 8);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a6a2a';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 20);
  ctx.lineTo(x - 6, y + 6);
  ctx.moveTo(x + 6, y - 20);
  ctx.lineTo(x + 6, y + 6);
  ctx.stroke();
}

function drawCrate(ctx, x, y) {
  shadow(ctx, x, y + 4, 15, 5, 0.18);
  ctx.fillStyle = '#a9773f';
  roundRect(ctx, x - 14, y - 20, 28, 24, 3);
  ctx.fill();
  ctx.strokeStyle = '#7d5528';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 14, y - 20, 28, 24);
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 8);
  ctx.lineTo(x + 14, y - 8);
  ctx.stroke();
  ctx.fillStyle = '#5f9a3a';
  ctx.beginPath();
  ctx.arc(x - 4, y - 22, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawScarecrow(ctx, x, y) {
  shadow(ctx, x, y + 2, 14, 5, 0.2);
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 44);
  ctx.moveTo(x - 20, y - 32);
  ctx.lineTo(x + 20, y - 32);
  ctx.stroke();
  ctx.fillStyle = '#c98a4a';
  roundRect(ctx, x - 12, y - 40, 24, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#e8d6a8';
  ctx.beginPath();
  ctx.arc(x, y - 46, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3a2a';
  ctx.beginPath();
  ctx.arc(x - 4, y - 47, 1.6, 0, Math.PI * 2);
  ctx.arc(x + 4, y - 47, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3a2a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y - 44, 4, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.fillStyle = '#d9b45e';
  ctx.beginPath();
  ctx.ellipse(x, y - 56, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8923f';
  ctx.beginPath();
  ctx.ellipse(x, y - 60, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSign(ctx, x, y, label) {
  shadow(ctx, x, y + 2, 12, 4, 0.18);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x - 3, y - 30, 6, 32);
  ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
  const w = Math.max(56, ctx.measureText(label).width + 16);
  ctx.fillStyle = '#c9a06a';
  roundRect(ctx, x - w / 2, y - 46, w, 22, 4);
  ctx.fill();
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#5a3a22';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 35);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawFlowerbed(ctx, x, y, hue) {
  const colors = ['#e86a8a', '#f0c04a', '#c98ae8', '#f08a4a'];
  ctx.fillStyle = '#6b4a30';
  roundRect(ctx, x - 18, y - 12, 36, 20, 6);
  ctx.fill();
  for (let i = 0; i < 7; i += 1) {
    const fx = x - 14 + hash(i, hue, 14) * 28;
    const fy = y - 10 + hash(hue, i, 15) * 15;
    ctx.strokeStyle = '#4f8f3a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 6);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.fillStyle = colors[(i + hue) % colors.length];
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f6e8a0';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRocks(ctx, x, y) {
  shadow(ctx, x, y + 4, 18, 6, 0.16);
  const rocks = [
    [-10, 0, 9],
    [6, -4, 7],
    [0, 4, 6],
  ];
  for (const [dx, dy, r] of rocks) {
    ctx.beginPath();
    ctx.ellipse(x + dx, y + dy, r, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#a8a094';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + dx - 2, y + dy - 2, r * 0.55, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#c2bab0';
    ctx.fill();
  }
}

function drawStump(ctx, x, y) {
  shadow(ctx, x, y + 2, 14, 5, 0.18);
  ctx.fillStyle = '#6b4a2c';
  roundRect(ctx, x - 12, y - 12, 24, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#a9773f';
  ctx.beginPath();
  ctx.ellipse(x, y - 12, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7d5528';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y - 12, 7, 3.4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBush(ctx, x, y) {
  shadow(ctx, x, y + 2, 20, 7, 0.16);
  for (const [dx, dy, r] of [[-10, -8, 12], [10, -8, 12], [0, -16, 14]]) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#3f7d34';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x - 4, y - 18, 7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(150,200,110,0.45)';
  ctx.fill();
  if (hash(x, y, 30) > 0.5) {
    ctx.fillStyle = '#e05a6a';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(x - 8 + i * 5, y - 10 + (i % 2) * 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFencePost(ctx, x, y, dir) {
  ctx.fillStyle = '#8a6a44';
  if (dir === 'h') {
    ctx.fillRect(x - TILE / 2, y - 22, TILE, 4);
    ctx.fillRect(x - TILE / 2, y - 12, TILE, 4);
  } else {
    ctx.fillRect(x - 2, y - 24, 4, 26);
  }
  ctx.fillStyle = '#a9855a';
  ctx.fillRect(x - 4, y - 28, 8, 30);
  ctx.fillStyle = '#c09a6a';
  ctx.fillRect(x - 4, y - 28, 8, 4);
}

function drawChicken(ctx, c, time) {
  const bob = Math.sin(time * 3 + c.phase) * 1.6;
  const x = c.x;
  const y = c.y + bob;
  const body = ['#f4e6cf', '#d9a05a', '#c98a4a'][c.tone] ?? '#f4e6cf';
  shadow(ctx, x, y + 8, 11, 4, 0.18);
  ctx.strokeStyle = '#d9a05a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 3, y + 4);
  ctx.lineTo(x - 3, y + 10);
  ctx.moveTo(x + 3, y + 4);
  ctx.lineTo(x + 3, y + 10);
  ctx.stroke();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + c.dir * 8, y - 8, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d94a3a';
  ctx.beginPath();
  ctx.arc(x + c.dir * 8, y - 14, 3, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a83a';
  ctx.beginPath();
  ctx.moveTo(x + c.dir * 14, y - 8);
  ctx.lineTo(x + c.dir * 19, y - 6);
  ctx.lineTo(x + c.dir * 14, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.arc(x + c.dir * 10, y - 9, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- farmer

function drawTool(ctx, tool, angle, scale) {
  ctx.save();
  ctx.scale(scale, scale);
  if (tool.id === 'hoe') {
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();
    ctx.fillStyle = '#b8bcc4';
    ctx.beginPath();
    ctx.moveTo(20, -6);
    ctx.lineTo(28, -2);
    ctx.lineTo(28, 4);
    ctx.lineTo(20, 2);
    ctx.closePath();
    ctx.fill();
  } else if (tool.id === 'can') {
    ctx.fillStyle = '#7aa8b8';
    roundRect(ctx, 2, -6, 14, 12, 3);
    ctx.fill();
    ctx.strokeStyle = '#7aa8b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, -2);
    ctx.lineTo(24, -8);
    ctx.stroke();
    ctx.strokeStyle = '#5a8a9a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(9, -6, 5, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else if (tool.id === 'sickle') {
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(16, 0, 9, -Math.PI * 0.9, Math.PI * 0.1);
    ctx.stroke();
  } else if (tool.id === 'basket') {
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(18, -4);
    ctx.lineTo(15, 6);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a9773f';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f6f0e0';
    ctx.beginPath();
    ctx.arc(8, -4, 3, 0, Math.PI * 2);
    ctx.arc(13, -4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#c9a06a';
    roundRect(ctx, 2, -5, 12, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#5f9a3a';
    ctx.beginPath();
    ctx.arc(8, -6, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, state, time) {
  const p = state.player;
  const x = p.x;
  const y = p.y;
  const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 2 : Math.sin(time * 2) * 0.6;
  const flip = p.facing === 'left' ? -1 : 1;
  const back = p.facing === 'up';

  shadow(ctx, x, y + 15, 13, 5.5, 0.26);

  ctx.save();
  ctx.translate(x, y - bob);

  // Legs.
  const step = p.moving ? Math.sin(p.walk) * 3 : 0;
  ctx.fillStyle = '#3a5a7a';
  roundRect(ctx, -7 + step * 0.5, 6, 6, 12, 2);
  ctx.fill();
  roundRect(ctx, 1 - step * 0.5, 6, 6, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a24';
  roundRect(ctx, -8 + step * 0.5, 16, 7, 4, 2);
  ctx.fill();
  roundRect(ctx, 1 - step * 0.5, 16, 7, 4, 2);
  ctx.fill();

  // Body: cream shirt, blue overalls.
  ctx.fillStyle = '#f2e6cc';
  roundRect(ctx, -9, -8, 18, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#3f6a92';
  roundRect(ctx, -8, -2, 16, 12, 4);
  ctx.fill();
  ctx.fillRect(-6, -9, 3, 9);
  ctx.fillRect(3, -9, 3, 9);
  ctx.fillStyle = '#e8c05a';
  ctx.beginPath();
  ctx.arc(-5, 0, 1.6, 0, Math.PI * 2);
  ctx.arc(5, 0, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Arms.
  ctx.fillStyle = '#f2e6cc';
  roundRect(ctx, -12, -6, 4.5, 12, 2);
  ctx.fill();
  roundRect(ctx, 7.5, -6, 4.5, 12, 2);
  ctx.fill();

  // Head.
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  if (!back) {
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.arc(-3.2 * flip, -17, 1.5, 0, Math.PI * 2);
    ctx.arc(3.2 * flip, -17, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,120,100,0.5)';
    ctx.beginPath();
    ctx.arc(-5.5 * flip, -14, 2, 0, Math.PI * 2);
    ctx.arc(5.5 * flip, -14, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#5a3a24';
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Straw hat.
  ctx.fillStyle = '#e8c878';
  ctx.beginPath();
  ctx.ellipse(0, -23, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0d68e';
  ctx.beginPath();
  ctx.ellipse(0, -27, 8.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9553f';
  ctx.fillRect(-8.5, -25, 17, 3);

  // Swing: arc the tool from behind the shoulder to the aimed tile.
  if (p.swing) {
    const t = Math.min(1, p.swing.t / SWING_TIME);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const base = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[p.facing] ?? 0;
    const angle = base - 1.25 + ease * 2.1;
    const hx = Math.cos(angle) * 17;
    const hy = Math.sin(angle) * 17 - 2;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    drawTool(ctx, p.swing.tool, angle, 1.25);
    ctx.restore();
    // Swoosh: a bright arc that traces the tool's path.
    const a0 = base - 1.25;
    const a1 = angle;
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    const fade = 0.55 * (1 - Math.abs(t - 0.5) * 2) + 0.12;
    ctx.beginPath();
    ctx.arc(0, -2, 34, lo, hi);
    ctx.strokeStyle = `rgba(255,246,220,${fade})`;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 27, lo, hi);
    ctx.strokeStyle = `rgba(255,255,255,${fade * 0.7})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Impact dust where the tool lands.
    if (t > 0.42) {
      const k = Math.min(1, (t - 0.42) / 0.4);
      ctx.fillStyle = `rgba(168,128,86,${0.55 * (1 - k)})`;
      for (let i = 0; i < 4; i += 1) {
        const a = -0.6 + i * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (14 + k * 20), 6 + Math.sin(a) * (6 + k * 10), 3 + k * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Idle: tool held at the side.
    const base = { right: 0.2, down: 1.1, left: Math.PI - 0.2, up: -1.2 }[p.facing] ?? 0.2;
    ctx.save();
    ctx.translate(Math.cos(base) * 10, Math.sin(base) * 10 + 2);
    ctx.rotate(base);
    drawTool(ctx, slotItem(state), base, 0.9);
    ctx.restore();
  }

  ctx.restore();
}

// ---------------------------------------------------------------- scene

function drawWatered(ctx, state) {
  for (const plot of state.world.plots) {
    if (!plot.crop?.watered) continue;
    ctx.fillStyle = 'rgba(40,60,90,0.22)';
    ctx.fillRect(plot.tx * TILE, plot.ty * TILE, TILE, TILE);
    ctx.fillStyle = 'rgba(150,200,255,0.18)';
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.arc(plot.tx * TILE + 12 + i * 14, plot.ty * TILE + 30, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawAim(ctx, state) {
  if (state.phase === 'sleep' || state.panel === 'plan') return;
  const { tx, ty } = aimTile(state);
  const x = tx * TILE;
  const y = ty * TILE;
  const item = slotItem(state);
  const color = item.kind === 'seed' ? 'rgba(180,240,150,' : 'rgba(255,235,180,';
  ctx.save();
  ctx.fillStyle = `${color}0.18)`;
  roundRect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 5);
  ctx.fill();
  ctx.strokeStyle = `${color}0.95)`;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 5]);
  ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
  ctx.setLineDash([]);
  ctx.strokeStyle = `${color}0.95)`;
  ctx.lineWidth = 4;
  const c = 9;
  for (const [cx, cy, sx, sy] of [
    [x + 2, y + 2, 1, 1],
    [x + TILE - 2, y + 2, -1, 1],
    [x + 2, y + TILE - 2, 1, -1],
    [x + TILE - 2, y + TILE - 2, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * c, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * c);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEffects(ctx, state, time) {
  for (const e of state.effects) {
    const x = e.tx * TILE + TILE / 2;
    const y = e.ty * TILE + TILE / 2;
    const k = 1 - e.life;
    if (e.type === 'water') {
      ctx.fillStyle = `rgba(140,200,255,${e.life})`;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(x - 10 + i * 7, y - 6 - k * 10 + (i % 2) * 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'dust') {
      ctx.fillStyle = `rgba(150,110,70,${e.life * 0.7})`;
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(x - 12 + i * 6, y + 6 - k * 8, 3 + k * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'harvest') {
      ctx.fillStyle = e.color ?? '#f0c04a';
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * k * 20, y - 8 + Math.sin(a) * k * 14, 2.4 * e.life + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'eggs') {
      ctx.fillStyle = '#f6f0e0';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x - 8 + i * 8, y - k * 16, 4, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'seed') {
      ctx.fillStyle = `rgba(160,230,120,${e.life})`;
      ctx.beginPath();
      ctx.arc(x, y - k * 12, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const f of state.floaters) {
    const x = f.tx * TILE + TILE / 2;
    const y = f.ty * TILE - 4 - (1 - f.life) * 26;
    const alpha = Math.min(1, f.life * 1.6);
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = `rgba(40,28,18,${alpha * 0.8})`;
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = `rgba(255,248,225,${alpha})`;
    ctx.fillText(f.text, x, y);
    ctx.textAlign = 'left';
  }
}

function drawLighting(ctx, state) {
  const minutes = clockMinutes(state);
  const t = (minutes - 360) / (1080 - 360);
  let tint = 'rgba(255,190,110,0)';
  if (t < 0.25) tint = `rgba(255,180,110,${0.16 * (1 - t / 0.25)})`;
  else if (t > 0.7) tint = `rgba(255,140,70,${0.22 * ((t - 0.7) / 0.3)})`;
  if (tint !== 'rgba(255,190,110,0)') {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  const v = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.35, VIEW.w / 2, VIEW.h / 2, VIEW.w * 0.72);
  v.addColorStop(0, 'rgba(30,20,10,0)');
  v.addColorStop(1, 'rgba(30,20,10,0.22)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

/** Clamped camera rect and the scale transform that frames it on the canvas. */
export function cameraView(cam) {
  const zoom = cam.zoom ?? 1;
  const vw = VIEW.w / zoom;
  const vh = VIEW.h / zoom;
  return {
    zoom,
    vw,
    vh,
    x: Math.max(0, Math.min(WORLD_W - vw, cam.x)),
    y: Math.max(0, Math.min(WORLD_H - vh, cam.y)),
  };
}

export function applyCamera(ctx, cam) {
  const v = cameraView(cam);
  ctx.save();
  if (v.zoom !== 1) {
    ctx.translate(VIEW.w / 2, VIEW.h / 2);
    ctx.scale(v.zoom, v.zoom);
    ctx.translate(-VIEW.w / 2, -VIEW.h / 2);
  }
  ctx.translate(-Math.round(v.x), -Math.round(v.y));
  return v;
}

export function drawScene(ctx, state, ground, time) {
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  const v = applyCamera(ctx, state.camera);
  const left = v.x - (VIEW.w / 2) * (1 / v.zoom - 1);
  const top = v.y - (VIEW.h / 2) * (1 / v.zoom - 1);

  ctx.drawImage(ground, left, top, v.vw, v.vh, left, top, v.vw, v.vh);
  drawWatered(ctx, state);

  for (const plot of state.world.plots) {
    if (plot.crop) drawCrop(ctx, plot.crop, plot.tx, plot.ty, TILE);
  }

  drawAim(ctx, state);

  const sortables = [];
  for (const p of state.world.props) {
    sortables.push({ y: p.ty * TILE + TILE, draw: () => drawProp(ctx, p, time) });
  }
  for (const seg of fenceSegments(FIELD_B)) {
    if (seg.dir === 'h' && seg.ty === FIELD_B.y - 1 && seg.tx === 41) continue;
    sortables.push({ y: seg.ty * TILE + TILE, draw: () => drawFencePost(ctx, seg.tx * TILE + TILE / 2, seg.ty * TILE + TILE, seg.dir) });
  }
  for (const c of state.world.chickens) {
    sortables.push({ y: c.y + 8, draw: () => drawChicken(ctx, c, time) });
  }
  sortables.push({ y: state.player.y + 16, draw: () => drawPlayer(ctx, state, time) });
  sortables.sort((a, b) => a.y - b.y);
  for (const s of sortables) s.draw();

  drawEffects(ctx, state, time);
  ctx.restore();

  drawLighting(ctx, state);
}

function drawProp(ctx, p, time) {
  const x = p.tx * TILE + TILE / 2;
  const y = p.ty * TILE + TILE;
  switch (p.type) {
    case 'tree':
      drawTree(ctx, x, y, p.size ?? 1, p.seed ?? 0);
      break;
    case 'house':
      drawHouse(ctx, p.tx * TILE, p.ty * TILE, 7 * TILE, 5 * TILE);
      break;
    case 'barn':
      drawBarn(ctx, p.tx * TILE, p.ty * TILE, 7 * TILE, 6 * TILE);
      break;
    case 'coop':
      drawCoop(ctx, p.tx * TILE, p.ty * TILE, 4 * TILE, 4 * TILE);
      break;
    case 'well':
      drawWell(ctx, x, y);
      break;
    case 'bench':
      drawBench(ctx, x, y);
      break;
    case 'lantern':
      drawLantern(ctx, x, y, time);
      break;
    case 'hay':
      drawHay(ctx, x, y);
      break;
    case 'crate':
      drawCrate(ctx, x, y);
      break;
    case 'scarecrow':
      drawScarecrow(ctx, x, y);
      break;
    case 'sign':
      drawSign(ctx, x, y, p.label ?? '');
      break;
    case 'flowerbed':
      drawFlowerbed(ctx, x, y, p.hue ?? 0);
      break;
    case 'rocks':
      drawRocks(ctx, x, y);
      break;
    case 'stump':
      drawStump(ctx, x, y);
      break;
    case 'bush':
      drawBush(ctx, x, y);
      break;
    default:
      break;
  }
}

export { roundRect, shadow, hash, WORLD_W, WORLD_H };
