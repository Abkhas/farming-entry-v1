// Crop catalogue and crop art. Each crop is a time-versus-money trade: a seed price,
// a sell price and a fixed number of watered days to ripen. drawCrop paints one plant
// from its four growth stages, so a field reads at a glance.

export const CROPS = [
  {
    id: 'sunroot',
    name: 'Sunroot',
    seed: 10,
    sell: 24,
    days: 2,
    hardy: false,
    color: '#f08a2a',
    dark: '#c96a16',
    leaf: '#4f9a3a',
    note: 'Quick cash, thin margin',
  },
  {
    id: 'emberbean',
    name: 'Emberbean',
    seed: 22,
    sell: 60,
    days: 3,
    hardy: false,
    color: '#d94a3a',
    dark: '#a92f24',
    leaf: '#3f8f3c',
    note: 'Balanced, steady',
  },
  {
    id: 'frostbell',
    name: 'Frostbell',
    seed: 35,
    sell: 95,
    days: 4,
    hardy: true,
    color: '#8fc7e8',
    dark: '#5a9cc4',
    leaf: '#4a8f5a',
    note: 'Survives the first frost',
  },
  {
    id: 'moonmelon',
    name: 'Moonmelon',
    seed: 60,
    sell: 175,
    days: 5,
    hardy: false,
    color: '#a8d8a0',
    dark: '#6aa86a',
    leaf: '#4f9a3a',
    note: 'Slow, heavy profit',
  },
  {
    id: 'honeygourd',
    name: 'Honeygourd',
    seed: 90,
    sell: 300,
    days: 6,
    hardy: false,
    color: '#f0b23c',
    dark: '#c07f16',
    leaf: '#4a8f38',
    note: 'Longest bet, best return',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

/** Coins per day of a seed's life, the number the shop sorts its advice by. */
export function profitPerDay(crop) {
  return (crop.sell - crop.seed) / crop.days;
}

/** 0 sprout, 1 young, 2 budding, 3 ripe. */
export function stageOf(crop) {
  const def = CROP_BY_ID[crop.kind];
  if (!def) return 0;
  const progress = crop.grow / def.days;
  return Math.min(3, Math.floor(progress * 4));
}

export function daysLeft(crop) {
  const def = CROP_BY_ID[crop.kind];
  return Math.max(0, def.days - crop.grow);
}

export function isRipe(crop) {
  const def = CROP_BY_ID[crop.kind];
  return def !== undefined && crop.grow >= def.days;
}

/** Stable per-tile jitter so a field looks hand-planted but never flickers. */
function jitter(tx, ty, salt) {
  const n = Math.sin(tx * 127.1 + ty * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function leaf(ctx, x, y, len, angle, fill, edge) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(len * 0.5, 0, len * 0.5, len * 0.26, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function sprout(ctx, x, y, leafColor, leafDark) {
  ctx.strokeStyle = leafDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  leaf(ctx, x, y - 7, 8, -0.6, leafColor, leafDark);
  leaf(ctx, x, y - 7, 8, Math.PI + 0.6, leafColor, leafDark);
}

function drawSunroot(ctx, x, y, stage, def, dead) {
  const leafColor = dead ? '#8b7a4a' : def.leaf;
  const leafDark = dead ? '#6b5c34' : '#2f6b24';
  if (stage === 0) return sprout(ctx, x, y, leafColor, leafDark);
  const fan = stage === 1 ? 4 : 5;
  for (let i = 0; i < fan; i += 1) {
    const a = -Math.PI / 2 + (i - (fan - 1) / 2) * 0.5;
    leaf(ctx, x, y - 4, stage === 1 ? 13 : 18, a, leafColor, leafDark);
  }
  if (stage >= 2) {
    ctx.beginPath();
    ctx.ellipse(x, y - 1, stage === 2 ? 5 : 9, stage === 2 ? 4 : 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = dead ? '#9a8455' : def.color;
    ctx.fill();
    ctx.strokeStyle = dead ? '#6b5c34' : def.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (stage === 3 && !dead) {
      ctx.beginPath();
      ctx.ellipse(x - 3, y - 4, 3, 2, -0.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,240,200,0.75)';
      ctx.fill();
    }
  }
}

function drawEmberbean(ctx, x, y, stage, def, dead) {
  const leafColor = dead ? '#8b7a4a' : def.leaf;
  const leafDark = dead ? '#6b5c34' : '#2b5f28';
  if (stage === 0) return sprout(ctx, x, y, leafColor, leafDark);
  const top = stage === 1 ? y - 16 : y - 26;
  ctx.strokeStyle = leafDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 5, y - 12, x, top);
  ctx.stroke();
  leaf(ctx, x + 2, y - 12, 10, -0.5, leafColor, leafDark);
  leaf(ctx, x - 1, y - 18, 9, Math.PI + 0.7, leafColor, leafDark);
  if (stage >= 2) {
    ctx.strokeStyle = '#a9773f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 2);
    ctx.lineTo(x - 8, top - 4);
    ctx.moveTo(x + 8, y - 2);
    ctx.lineTo(x + 8, top - 4);
    ctx.moveTo(x - 9, top - 2);
    ctx.lineTo(x + 9, top - 2);
    ctx.stroke();
  }
  if (stage === 2) {
    ctx.beginPath();
    ctx.arc(x + 4, y - 20, 3, 0, Math.PI * 2);
    ctx.fillStyle = dead ? '#9a8455' : '#f7e2a0';
    ctx.fill();
  }
  if (stage === 3) {
    const pods = dead ? ['#9a8455', '#9a8455'] : [def.color, def.color];
    for (let i = 0; i < 2; i += 1) {
      const px = x - 5 + i * 10;
      const py = y - 12 - i * 8;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(0.35 - i * 0.25);
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.5, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = pods[i];
      ctx.fill();
      ctx.strokeStyle = dead ? '#6b5c34' : def.dark;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawFrostbell(ctx, x, y, stage, def, dead) {
  const leafColor = dead ? '#8b7a4a' : def.leaf;
  const leafDark = dead ? '#6b5c34' : '#2b5f28';
  if (stage === 0) return sprout(ctx, x, y, leafColor, leafDark);
  const top = stage === 1 ? y - 14 : y - 24;
  ctx.strokeStyle = leafDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, top);
  ctx.stroke();
  leaf(ctx, x, y - 9, 10, -0.7, leafColor, leafDark);
  leaf(ctx, x, y - 13, 9, Math.PI + 0.8, leafColor, leafDark);
  if (stage === 2) {
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x + (i === 0 ? -4 : 4), top + 2, 3, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = dead ? '#9a8455' : '#cfe6f2';
      ctx.fill();
      ctx.strokeStyle = dead ? '#6b5c34' : def.dark;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  if (stage === 3) {
    for (let i = 0; i < 3; i += 1) {
      const bx = x + (i - 1) * 8;
      const by = top + (i === 1 ? -3 : 2);
      ctx.beginPath();
      ctx.moveTo(bx - 5, by);
      ctx.quadraticCurveTo(bx - 5, by + 9, bx, by + 9);
      ctx.quadraticCurveTo(bx + 5, by + 9, bx + 5, by);
      ctx.closePath();
      ctx.fillStyle = dead ? '#9a8455' : def.color;
      ctx.fill();
      ctx.strokeStyle = dead ? '#6b5c34' : def.dark;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    if (!dead) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(x - 10 + i * 9, top - 6 + (i % 2) * 4, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawMoonmelon(ctx, x, y, stage, def, dead) {
  const leafColor = dead ? '#8b7a4a' : def.leaf;
  const leafDark = dead ? '#6b5c34' : '#2b5f28';
  if (stage === 0) return sprout(ctx, x, y, leafColor, leafDark);
  leaf(ctx, x - 4, y - 6, 14, -0.35, leafColor, leafDark);
  leaf(ctx, x + 4, y - 8, 13, Math.PI + 0.45, leafColor, leafDark);
  if (stage === 1) {
    leaf(ctx, x, y - 12, 11, -1.2, leafColor, leafDark);
    return;
  }
  const r = stage === 2 ? 7 : 13;
  ctx.beginPath();
  ctx.ellipse(x, y - r + 2, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fillStyle = dead ? '#9a8455' : def.color;
  ctx.fill();
  ctx.strokeStyle = dead ? '#6b5c34' : def.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (!dead) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.6;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x + i * r * 0.45, y - r + 2, r * 0.22, r * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 1.2, 3, 2, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
  }
}

function drawHoneygourd(ctx, x, y, stage, def, dead) {
  const leafColor = dead ? '#8b7a4a' : def.leaf;
  const leafDark = dead ? '#6b5c34' : '#2b5f28';
  if (stage === 0) return sprout(ctx, x, y, leafColor, leafDark);
  leaf(ctx, x - 5, y - 5, 15, -0.25, leafColor, leafDark);
  leaf(ctx, x + 5, y - 7, 14, Math.PI + 0.3, leafColor, leafDark);
  if (stage === 1) return;
  const r = stage === 2 ? 6 : 11;
  ctx.beginPath();
  ctx.ellipse(x, y - r + 1, r, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = dead ? '#9a8455' : def.color;
  ctx.fill();
  ctx.strokeStyle = dead ? '#6b5c34' : def.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (!dead) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r, r * 0.45, Math.PI * 0.9, Math.PI * 1.6);
    ctx.stroke();
    ctx.strokeStyle = '#6b7a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2 + 2);
    ctx.quadraticCurveTo(x + 5, y - r * 2 - 4, x + 9, y - r * 2 - 1);
    ctx.stroke();
  }
}

const ART = {
  sunroot: drawSunroot,
  emberbean: drawEmberbean,
  frostbell: drawFrostbell,
  moonmelon: drawMoonmelon,
  honeygourd: drawHoneygourd,
};

/** Paint one crop on its tile. `tx,ty` are tile coordinates, used for stable jitter. */
export function drawCrop(ctx, crop, tx, ty, tile) {
  const def = CROP_BY_ID[crop.kind];
  if (!def) return;
  const stage = stageOf(crop);
  const dead = crop.dead === true;
  const x = tx * tile + tile * 0.5 + (jitter(tx, ty, 1) - 0.5) * 3;
  const y = ty * tile + tile * 0.72;
  const scale = 0.9 + jitter(tx, ty, 2) * 0.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  if (stage === 3 && !dead) {
    const glow = ctx.createRadialGradient(x, y - 12, 2, x, y - 12, 18);
    glow.addColorStop(0, 'rgba(255,240,190,0.28)');
    glow.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 12, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ART[crop.kind](ctx, x, y, stage, def, dead);
  ctx.restore();
}
