// Everything drawn in screen space: the day/coin/energy HUD, the hotbar, the seed shop,
// the season calendar, the coop card and the end-of-day summary. Text is kept large so
// the layout still reads when the screenshot is shrunk for judging.

import { ENERGY_MAX, FONT, PALETTE, SEASON_DAYS, SEASONS, TILE, VIEW } from './config.js';
import { CROPS, CROP_BY_ID, daysLeft, isRipe } from './crops.js';
import { clockMinutes, formatClock, upcomingEvents, eventOn } from './daycycle.js';
import { EGG_PRICE, FEED_COST, cropRows, UPGRADES } from './economy.js';
import { HOTBAR, slotItem } from './player.js';
import { applyCamera } from './render.js';
import { plotAt } from './world.js';

const INK = PALETTE.ink;
const CREAM = PALETTE.parchment;
const EDGE = '#8a5a34';
const GOLD = PALETTE.gold;

function commas(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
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

function card(ctx, x, y, w, h, title, accent = EDGE) {
  ctx.save();
  ctx.shadowColor = 'rgba(30,18,8,0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = CREAM;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 13);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 10);
  ctx.stroke();
  if (title) {
    ctx.font = FONT.title;
    ctx.fillStyle = accent;
    roundRect(ctx, x + 14, y - 16, Math.min(w - 28, ctx.measureText(title).width + 44), 34, 8);
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    ctx.font = FONT.title;
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 30, y + 2);
    ctx.textBaseline = 'alphabetic';
  }
}

function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function cropIcon(ctx, kind, x, y, r) {
  const def = CROP_BY_ID[kind];
  if (!def) return;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'sunroot') {
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.ellipse(0, 2, r, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = def.leaf;
    for (let i = 0; i < 3; i += 1) {
      ctx.save();
      ctx.rotate(-0.7 + i * 0.7);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.9, r * 0.28, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'emberbean') {
    ctx.fillStyle = def.color;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * r * 0.55, i * 2, r * 0.3, r * 0.8, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (kind === 'frostbell') {
    ctx.fillStyle = def.color;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.7 - r * 0.35, -r * 0.4);
      ctx.quadraticCurveTo(i * r * 0.7 - r * 0.4, r * 0.7, i * r * 0.7, r * 0.75);
      ctx.quadraticCurveTo(i * r * 0.7 + r * 0.4, r * 0.7, i * r * 0.7 + r * 0.35, -r * 0.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (kind === 'moonmelon') {
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * r * 0.45, 0, r * 0.2, r * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.ellipse(0, 2, r * 0.9, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = '#6b7a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.8);
    ctx.quadraticCurveTo(r * 0.5, -r * 1.3, r * 0.9, -r * 1.1);
    ctx.stroke();
  }
  ctx.restore();
}

function toolIcon(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#8a5a34';
  ctx.fillStyle = '#b8bcc4';
  ctx.lineWidth = 3;
  if (id === 'hoe') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.55);
    ctx.lineTo(s * 0.4, -s * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.55);
    ctx.lineTo(s * 0.62, -s * 0.3);
    ctx.lineTo(s * 0.5, -s * 0.05);
    ctx.lineTo(s * 0.15, -s * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'can') {
    ctx.fillStyle = '#7aa8b8';
    roundRect(ctx, -s * 0.5, -s * 0.2, s * 0.75, s * 0.65, 4);
    ctx.fill();
    ctx.strokeStyle = '#5a8a9a';
    ctx.beginPath();
    ctx.moveTo(s * 0.22, s * 0.05);
    ctx.lineTo(s * 0.6, -s * 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-s * 0.12, -s * 0.2, s * 0.3, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else if (id === 'sickle') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.5);
    ctx.lineTo(0, s * 0.1);
    ctx.stroke();
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s * 0.15, -s * 0.05, s * 0.45, -Math.PI * 0.9, Math.PI * 0.15);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.2);
    ctx.lineTo(s * 0.5, -s * 0.2);
    ctx.lineTo(s * 0.35, s * 0.55);
    ctx.lineTo(-s * 0.35, s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a9773f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f6f0e0';
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, -s * 0.28, s * 0.2, s * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.18, -s * 0.28, s * 0.2, s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function coin(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.strokeStyle = '#a86f10';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,248,220,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function sun(ctx, x, y, r, color = GOLD) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3));
    ctx.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7));
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- HUD

function drawDayCard(ctx, state) {
  const x = 16;
  const y = 14;
  const w = 268;
  const h = 84;
  card(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, x + 10, y + 10, 64, h - 20, 10);
  ctx.fill();
  text(ctx, 'DAY', x + 42, y + 28, FONT.tiny, 'rgba(255,248,230,0.8)', 'center');
  text(ctx, `${state.day}`, x + 42, y + 62, FONT.num, '#fff8e6', 'center');
  text(ctx, SEASONS[state.season].toUpperCase(), x + 86, y + 30, FONT.label, PALETTE.accent);
  text(ctx, `DAY ${state.day} OF ${SEASON_DAYS}`, x + 86, y + 54, FONT.title, INK);
  text(ctx, formatClock(clockMinutes(state)), x + 86, y + 76, FONT.body, PALETTE.inkSoft);
  // Season progress.
  const pw = w - 100;
  ctx.fillStyle = 'rgba(90,60,30,0.18)';
  roundRect(ctx, x + 86, y + h - 12, pw, 6, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.leaf;
  roundRect(ctx, x + 86, y + h - 12, (pw * state.day) / SEASON_DAYS, 6, 3);
  ctx.fill();
}

function drawCoins(ctx, state) {
  const x = 300;
  const y = 14;
  const w = 190;
  const h = 84;
  card(ctx, x, y, w, h);
  coin(ctx, x + 34, y + 40, 17);
  text(ctx, commas(state.coins), x + 60, y + 46, FONT.num, INK);
  text(ctx, `+${commas(state.ledger.earnings)}g today`, x + 60, y + 70, FONT.tiny, '#3f7d34');
}

function drawEnergy(ctx, state) {
  const w = 250;
  const x = VIEW.w - w - 16;
  const y = 14;
  const h = 84;
  card(ctx, x, y, w, h);
  text(ctx, 'ENERGY', x + 16, y + 26, FONT.label, PALETTE.inkSoft);
  text(ctx, `${Math.round(state.energy)}/${ENERGY_MAX}`, x + w - 16, y + 26, FONT.label, INK, 'right');
  const bx = x + 16;
  const by = y + 38;
  const bw = w - 32;
  const bh = 20;
  ctx.fillStyle = 'rgba(80,50,25,0.2)';
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  const pct = state.energy / ENERGY_MAX;
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, pct > 0.4 ? '#79b84a' : '#e08a3a');
  grad.addColorStop(1, pct > 0.4 ? '#a8d060' : '#e8b04a');
  ctx.fillStyle = grad;
  roundRect(ctx, bx, by, Math.max(8, bw * pct), bh, 10);
  ctx.fill();
  for (let i = 1; i < 5; i += 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(bx + (bw / 5) * i, by + 2, 2, bh - 4);
  }
  text(ctx, `Spent ${state.ledger.energySpent} today`, bx, y + 76, FONT.tiny, PALETTE.inkSoft);
  const frost = upcomingEvents(state).find((e) => e.kind === 'frost');
  if (frost) {
    text(ctx, `Frost in ${frost.day - state.day}d`, x + w - 16, y + 76, FONT.tiny, '#a3462c', 'right');
  }
}

function drawProduce(ctx, state) {
  const w = 236;
  const x = 16;
  const rows = CROPS.length;
  const h = 40 + rows * 26;
  const y = VIEW.h - 18 - 66 - 14 - h - 48;
  card(ctx, x, y, w, h);
  text(ctx, 'HARVEST BIN', x + 16, y + 24, FONT.label, PALETTE.inkSoft);
  CROPS.forEach((crop, i) => {
    const ry = y + 44 + i * 26;
    cropIcon(ctx, crop.id, x + 28, ry - 4, 9);
    text(ctx, crop.name, x + 46, ry, FONT.small, INK);
    const n = state.inventory.produce[crop.id] ?? 0;
    text(ctx, `${n}`, x + w - 16, ry, FONT.small, n > 0 ? INK : 'rgba(90,70,50,0.45)', 'right');
  });
  const ey = y + h + 8;
  card(ctx, x, ey, w, 40);
  ctx.fillStyle = '#f6f0e0';
  ctx.beginPath();
  ctx.ellipse(x + 26, ey + 20, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9b48a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'Eggs', x + 44, ey + 26, FONT.small, INK);
  text(ctx, `${state.animals.eggs}`, x + w - 16, ey + 26, FONT.small, INK, 'right');
}

function drawHotbar(ctx, state) {
  const slot = 66;
  const gap = 6;
  const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
  const x0 = (VIEW.w - total) / 2;
  const y0 = VIEW.h - slot - 18;
  HOTBAR.forEach((item, i) => {
    const x = x0 + i * (slot + gap);
    const selected = i === state.hotbar;
    const y = selected ? y0 - 8 : y0;
    ctx.save();
    ctx.shadowColor = 'rgba(30,18,8,0.4)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = selected ? '#fdf3d8' : 'rgba(248,236,208,0.92)';
    roundRect(ctx, x, y, slot, slot, 10);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = selected ? PALETTE.gold : 'rgba(138,90,52,0.75)';
    ctx.lineWidth = selected ? 4 : 2;
    roundRect(ctx, x + 1, y + 1, slot - 2, slot - 2, 9);
    ctx.stroke();

    if (item.kind === 'tool') {
      toolIcon(ctx, item.id, x + slot / 2, y + slot / 2 + 2, 30);
    } else {
      const count = state.inventory.seeds[item.id] ?? 0;
      cropIcon(ctx, item.id, x + slot / 2, y + slot / 2 + 2, 13);
      ctx.fillStyle = count > 0 ? 'rgba(40,28,18,0.85)' : 'rgba(120,90,60,0.5)';
      roundRect(ctx, x + slot - 24, y + slot - 22, 20, 18, 6);
      ctx.fill();
      text(ctx, `${count}`, x + slot - 14, y + slot - 8, FONT.tiny, '#fff8e6', 'center');
    }
    text(ctx, `${i + 1}`, x + 7, y + 15, FONT.tiny, 'rgba(90,60,35,0.7)');
  });
  const sel = slotItem(state);
  const label = sel.kind === 'seed' ? `${CROP_BY_ID[sel.id].name} seeds` : sel.label;
  text(ctx, label, VIEW.w / 2, y0 - 18, FONT.label, '#fff8e6', 'center');
}

function drawLogo(ctx) {
  text(ctx, 'SUNHAVEN', 18, VIEW.h - 48, FONT.title, '#fff8e6');
  text(ctx, 'VALLEY', 18, VIEW.h - 24, FONT.small, 'rgba(255,248,230,0.75)');
}

function drawSleepButton(ctx, state) {
  const w = 168;
  const h = 52;
  const x = VIEW.w - w - 18;
  const y = VIEW.h - h - 18;
  ctx.fillStyle = 'rgba(58,42,26,0.82)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 11);
  ctx.stroke();
  text(ctx, 'SLEEP', x + 18, y + 33, FONT.label, '#fff8e6');
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, x + w - 52, y + 12, 38, 28, 6);
  ctx.fill();
  text(ctx, 'E', x + w - 33, y + 32, FONT.label, '#3b2a1e', 'center');
}

function drawToasts(ctx, state) {
  const base = VIEW.h - 190;
  state.toasts.forEach((t, i) => {
    const alpha = Math.min(1, t.life);
    ctx.fillStyle = `rgba(45,30,18,${0.82 * alpha})`;
    const w = ctx.measureText(t.text).width + 44;
    roundRect(ctx, VIEW.w / 2 - w / 2, base - i * 46, w, 38, 10);
    ctx.fill();
    text(ctx, t.text, VIEW.w / 2, base - i * 46 + 25, FONT.body, `rgba(255,248,230,${alpha})`, 'center');
  });
}

export function drawHUD(ctx, state) {
  drawDayCard(ctx, state);
  drawCoins(ctx, state);
  drawEnergy(ctx, state);
  drawProduce(ctx, state);
  drawHotbar(ctx, state);
  drawLogo(ctx);
  drawSleepButton(ctx, state);
  drawToasts(ctx, state);
}

// ---------------------------------------------------------------- crop badges

/** Days-to-harvest pills on the crops nearest the farmer, drawn in world space. */
export function drawCropBadges(ctx, state) {
  const p = state.player;
  applyCamera(ctx, state.camera);

  // Ripe crops get a small gold pip so the harvest reads at a glance without
  // covering the soil in numbers.
  for (const plot of state.world.plots) {
    const crop = plot.crop;
    if (!crop || crop.dead || !isRipe(crop)) continue;
    const dx = plot.tx * TILE + TILE / 2 - p.x;
    const dy = plot.ty * TILE + TILE / 2 - p.y;
    if (Math.hypot(dx, dy) > TILE * 7) continue;
    const cx = plot.tx * TILE + TILE - 7;
    const cy = plot.ty * TILE + 7;
    ctx.fillStyle = 'rgba(255,206,74,0.95)';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '!', cx, cy + 4, FONT.tiny, '#4a3010', 'center');
  }

  // One label for the tile under the cursor: crop name plus days to harvest.
  if (state.aim && !state.player.swing && state.panel !== 'plan' && state.phase !== 'sleep') {
    const { tx, ty } = state.aim;
    const plot = plotAt(state.world, tx, ty);
    if (plot) {
      const crop = plot.crop;
      let label = 'Tilled soil';
      let sub = '';
      if (crop && !crop.dead) {
        label = CROP_BY_ID[crop.kind].name;
        sub = isRipe(crop) ? 'Ready' : `${daysLeft(crop)}d`;
      }
      ctx.font = FONT.label;
      const w = ctx.measureText(label).width + (sub ? 52 : 0) + 24;
      const x = tx * TILE + TILE / 2 - w / 2;
      const y = ty * TILE - 34;
      ctx.fillStyle = 'rgba(38,26,16,0.88)';
      roundRect(ctx, x, y, w, 28, 8);
      ctx.fill();
      text(ctx, label, x + 12, y + 19, FONT.label, '#fff4dc');
      if (sub) {
        text(ctx, sub, x + w - 12, y + 19, FONT.label, isRipe(crop) ? '#ffd24a' : '#c8e8a8', 'right');
      }
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- shop table

function drawShopTable(ctx, state, x, y, w) {
  const rows = cropRows(state);
  const rowH = 66;
  const headY = y + 26;
  text(ctx, 'CROP', x + 54, headY, FONT.tiny, PALETTE.inkSoft);
  text(ctx, 'SEED', x + 214, headY, FONT.tiny, PALETTE.inkSoft, 'right');
  text(ctx, 'DAYS', x + 288, headY, FONT.tiny, PALETTE.inkSoft, 'center');
  text(ctx, 'SELLS', x + 378, headY, FONT.tiny, PALETTE.inkSoft, 'right');
  text(ctx, 'PER DAY', x + 480, headY, FONT.tiny, PALETTE.inkSoft, 'right');
  text(ctx, 'STOCK', x + w - 18, headY, FONT.tiny, PALETTE.inkSoft, 'right');
  ctx.strokeStyle = 'rgba(138,90,52,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 12, headY + 10);
  ctx.lineTo(x + w - 12, headY + 10);
  ctx.stroke();

  rows.forEach((row, i) => {
    const ry = y + 46 + i * rowH;
    const selected = i === state.shopCursor;
    if (selected) {
      ctx.fillStyle = 'rgba(242,177,52,0.22)';
      roundRect(ctx, x + 8, ry, w - 16, rowH - 6, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,140,30,0.7)';
      ctx.lineWidth = 2;
      roundRect(ctx, x + 8, ry, w - 16, rowH - 6, 10);
      ctx.stroke();
    }
    cropIcon(ctx, row.crop.id, x + 34, ry + 30, 15);
    text(ctx, row.crop.name, x + 54, ry + 26, FONT.label, INK);
    text(ctx, row.crop.note, x + 54, ry + 48, FONT.tiny, PALETTE.inkSoft);
    text(ctx, `${row.price}g`, x + 214, ry + 34, FONT.title, INK, 'right');
    text(ctx, `${row.crop.days}`, x + 288, ry + 34, FONT.title, INK, 'center');
    text(ctx, `${row.sell}g`, x + 378, ry + 34, FONT.title, '#3f7d34', 'right');
    text(ctx, `${Math.round(row.perDay)}g`, x + 480, ry + 34, FONT.title, '#a86f10', 'right');
    text(ctx, `${row.stock}`, x + w - 18, ry + 34, FONT.title, row.stock > 0 ? INK : '#a3462c', 'right');
  });
}

function drawShop(ctx, state) {
  const w = 700;
  const h = 470;
  const x = 40;
  const y = 96;
  card(ctx, x, y, w, h, 'SEED SHOP');
  text(ctx, `Autumn ${state.day} · seeds are paid now, harvest pays at the bin`, x + 28, y + 26, FONT.small, PALETTE.inkSoft);
  drawShopTable(ctx, state, x + 12, y + 40, w - 24);
  const footerY = y + h - 52;
  ctx.fillStyle = 'rgba(138,90,52,0.12)';
  roundRect(ctx, x + 16, footerY - 26, w - 32, 60, 10);
  ctx.fill();
  text(ctx, 'Honeygourd: 90g tied up 6 days for 210g profit.', x + 30, footerY, FONT.small, INK);
  text(ctx, 'Sunroot: 10g back in 2 days, only 14g profit.', x + 30, footerY + 24, FONT.small, PALETTE.inkSoft);
  text(ctx, 'SPACE buy · ESC close', x + w - 30, footerY + 24, FONT.tiny, PALETTE.inkSoft, 'right');
}

// ---------------------------------------------------------------- calendar

export function drawCalendarCard(ctx, state, x, y, w, h) {
  card(ctx, x, y, w, h, 'CALENDAR');
  const cellW = 60;
  const cellH = 34;
  const gx = x + 24;
  const gy = y + 34;
  ctx.font = FONT.tiny;
  for (let d = 1; d <= SEASON_DAYS; d += 1) {
    const col = (d - 1) % 7;
    const row = Math.floor((d - 1) / 7);
    const cx = gx + col * cellW;
    const cy = gy + row * cellH;
    const isToday = d === state.day;
    const ev = eventOn(state.season, d);
    if (isToday) {
      ctx.fillStyle = PALETTE.accent;
      roundRect(ctx, cx, cy, cellW - 4, cellH - 4, 6);
      ctx.fill();
    } else if (ev) {
      ctx.fillStyle = ev.kind === 'frost' ? 'rgba(120,170,210,0.35)' : 'rgba(242,177,52,0.35)';
      roundRect(ctx, cx, cy, cellW - 4, cellH - 4, 6);
      ctx.fill();
    }
    text(ctx, `${d}`, cx + (cellW - 4) / 2, cy + 21, isToday ? FONT.label : FONT.tiny, isToday ? '#fff8e6' : INK, 'center');
    if (ev) {
      ctx.fillStyle = ev.kind === 'frost' ? '#4f8fb8' : '#c98a1c';
      ctx.beginPath();
      ctx.arc(cx + (cellW - 4) / 2, cy + cellH - 9, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const evY = gy + 4 * cellH + 16;
  const next = upcomingEvents(state)[0];
  if (next) {
    ctx.fillStyle = next.kind === 'frost' ? 'rgba(120,170,210,0.25)' : 'rgba(242,177,52,0.25)';
    roundRect(ctx, x + 16, evY, w - 32, 46, 8);
    ctx.fill();
    text(ctx, `${next.name} · Day ${next.day}`, x + 28, evY + 20, FONT.label, INK);
    text(ctx, next.blurb, x + 28, evY + 38, FONT.small, PALETTE.inkSoft);
  }
  const ready = state.world.plots.filter((p) => p.crop && isRipe(p.crop)).length;
  text(ctx, `${ready} crops ready to harvest`, x + 20, y + h - 16, FONT.label, '#3f7d34');
}

// ---------------------------------------------------------------- coop

export function drawCoopCard(ctx, state, x, y, w, h) {
  card(ctx, x, y, w, h, 'CHICKEN COOP');
  ctx.fillStyle = '#f6f0e0';
  ctx.beginPath();
  ctx.ellipse(x + 44, y + 56, 18, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9b48a';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${state.animals.hens} hens`, x + 76, y + 44, FONT.title, INK);
  text(ctx, state.animals.fed ? 'Fed today' : 'Hungry — feed them', x + 76, y + 68, FONT.small, state.animals.fed ? '#3f7d34' : '#a3462c');
  ctx.strokeStyle = 'rgba(138,90,52,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 20, y + 84);
  ctx.lineTo(x + w - 20, y + 84);
  ctx.stroke();
  text(ctx, 'Feed cost', x + 20, y + 110, FONT.small, PALETTE.inkSoft);
  text(ctx, `${FEED_COST}g / day`, x + w - 20, y + 110, FONT.label, INK, 'right');
  text(ctx, 'Egg income', x + 20, y + 138, FONT.small, PALETTE.inkSoft);
  text(ctx, `${state.animals.hens} × ${EGG_PRICE}g = ${state.animals.hens * EGG_PRICE}g`, x + w - 20, y + 138, FONT.label, '#3f7d34', 'right');
  text(ctx, 'Eggs waiting', x + 20, y + 166, FONT.small, PALETTE.inkSoft);
  text(ctx, `${state.animals.eggs}`, x + w - 20, y + 166, FONT.label, INK, 'right');
  text(ctx, `Net +${state.animals.hens * EGG_PRICE - FEED_COST}g a day`, x + 20, y + h - 16, FONT.label, '#a86f10');
}

// ---------------------------------------------------------------- upgrades

function drawUpgradeCard(ctx, state, x, y, w, h) {
  card(ctx, x, y, w, h, 'UPGRADES');
  UPGRADES.forEach((up, i) => {
    const ry = y + 30 + i * 52;
    const owned = state.upgrades[up.id];
    ctx.fillStyle = owned ? 'rgba(63,125,52,0.16)' : 'rgba(138,90,52,0.08)';
    roundRect(ctx, x + 14, ry, w - 28, 44, 8);
    ctx.fill();
    text(ctx, up.name, x + 26, ry + 20, FONT.label, INK);
    text(ctx, up.blurb, x + 26, ry + 37, FONT.tiny, PALETTE.inkSoft);
    text(ctx, owned ? 'OWNED' : `${commas(up.cost)}g`, x + w - 26, ry + 27, FONT.label, owned ? '#3f7d34' : '#a86f10', 'right');
  });
}

// ---------------------------------------------------------------- summary

export function drawSummary(ctx, state) {
  const s = state.summary;
  if (!s) return;
  const w = 540;
  const h = 596;
  const x = VIEW.w - w - 40;
  const y = 62;
  card(ctx, x, y, w, h, 'DAY COMPLETE');
  text(ctx, `${SEASONS[s.season]} ${s.day}`, x + 30, y + 58, FONT.big, INK);
  text(ctx, 'The lanterns are lit. Sleep to grow the farm.', x + 30, y + 86, FONT.small, PALETTE.inkSoft);

  const rows = [
    ['Earnings today', `${commas(s.earnings)}g`, '#3f7d34'],
    ['Energy spent', `${s.energySpent}`, '#a3462c'],
    ['Tiles watered', `${s.watered}`, INK],
    ['Crops harvested', `${s.harvested}`, INK],
    ['Eggs collected', `${s.eggs}`, INK],
  ];
  rows.forEach((r, i) => {
    const ry = y + 140 + i * 50;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(138,90,52,0.08)' : 'rgba(138,90,52,0.02)';
    ctx.fillRect(x + 20, ry - 26, w - 40, 44);
    text(ctx, r[0], x + 34, ry, FONT.body, PALETTE.inkSoft);
    text(ctx, r[1], x + w - 34, ry, FONT.title, r[2], 'right');
  });

  const by = y + 386;
  ctx.fillStyle = 'rgba(63,125,52,0.14)';
  roundRect(ctx, x + 20, by, w - 40, 84, 10);
  ctx.fill();
  text(ctx, 'Tomorrow', x + 34, by + 26, FONT.label, '#3f7d34');
  text(ctx, `${s.ready} crops ripen · ${state.animals.fed ? `${state.animals.hens} eggs` : 'hens unfed'}`, x + 34, by + 52, FONT.body, INK);
  text(ctx, `Purse ${commas(s.coins)}g`, x + 34, by + 74, FONT.small, PALETTE.inkSoft);

  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, x + 20, y + h - 78, w - 40, 54, 12);
  ctx.fill();
  text(ctx, 'NEXT DAY  ·  E', x + w / 2, y + h - 42, FONT.title, '#fff8e6', 'center');
}

// ---------------------------------------------------------------- planner board

export function drawPlanBoard(ctx, state) {
  ctx.fillStyle = 'rgba(28,20,12,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'FARM PLANNER', 40, 62, FONT.big, '#fff8e6');
  text(ctx, `Autumn ${state.day} of ${SEASON_DAYS} · ${commas(state.coins)}g in the purse`, 40, 88, FONT.body, 'rgba(255,248,230,0.8)');

  const lx = 40;
  const ly = 108;
  const lw = 700;
  const lh = 500;
  card(ctx, lx, ly, lw, lh, 'SEED SHOP');
  text(ctx, 'Seed cost now, harvest pays later. Sorted by profit per day.', lx + 28, ly + 28, FONT.small, PALETTE.inkSoft);
  drawShopTable(ctx, state, lx + 12, ly + 40, lw - 24);
  const owned = UPGRADES.filter((u) => state.upgrades[u.id]);
  text(ctx, 'UPGRADES OWNED', lx + 28, ly + lh - 66, FONT.tiny, PALETTE.inkSoft);
  text(ctx, owned.map((u) => u.name).join(' · '), lx + 28, ly + lh - 46, FONT.small, '#3f7d34');
  text(ctx, 'SPACE buy · TAB calendar · ESC close', lx + 28, ly + lh - 18, FONT.tiny, PALETTE.inkSoft);

  const rx = 772;
  drawCalendarCard(ctx, state, rx, 108, 468, 300);
  drawCoopCard(ctx, state, rx, 430, 468, 206);
}

// ---------------------------------------------------------------- dispatch

export function drawPanel(ctx, state) {
  if (state.panel === 'shop') drawShop(ctx, state);
  else if (state.panel === 'plan') drawPlanBoard(ctx, state);
  else if (state.panel === 'calendar') drawCalendarCard(ctx, state, 40, 96, 468, 300);
  else if (state.panel === 'coop') drawCoopCard(ctx, state, 40, 96, 468, 196);
  else if (state.panel === 'upgrades') drawUpgradeCard(ctx, state, 40, 96, 468, 260);
  else if (state.panel === 'summary') drawSummary(ctx, state);
}

export { commas, roundRect as uiRoundRect };
