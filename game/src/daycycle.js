// The clock, the energy budget, and the end-of-day rollover. A day is 90 seconds of
// real time from 06:00 to 24:00; sleeping banks the day's earnings and grows the farm.

import {
  CLOCK_END,
  CLOCK_START,
  DAY_SECONDS,
  ENERGY_MAX,
  SEASON_DAYS,
  SEASONS,
} from './config.js';
import { CROP_BY_ID, isRipe } from './crops.js';

export const EVENTS = [
  { season: 2, day: 16, kind: 'festival', name: 'Harvest Festival', blurb: 'Produce sells for +50%' },
  { season: 2, day: 24, kind: 'frost', name: 'First Frost', blurb: 'Tender crops wither' },
  { season: 1, day: 18, kind: 'festival', name: 'Sun Market', blurb: 'Produce sells for +40%' },
  { season: 0, day: 20, kind: 'festival', name: 'Seed Fair', blurb: 'Seeds are 25% off' },
];

export function eventOn(season, day) {
  return EVENTS.find((e) => e.season === season && e.day === day) ?? null;
}

export function upcomingEvents(state) {
  return EVENTS.filter((e) => e.season === state.season && e.day >= state.day).sort((a, b) => a.day - b.day);
}

export function clockMinutes(state) {
  const t = Math.min(1, state.elapsed / DAY_SECONDS);
  return CLOCK_START + t * (CLOCK_END - CLOCK_START);
}

export function formatClock(minutes) {
  const m = Math.floor(minutes / 5) * 5;
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function dayFraction(state) {
  return Math.min(1, state.elapsed / DAY_SECONDS);
}

export function spendEnergy(state, amount) {
  const spent = Math.min(state.energy, amount);
  state.energy -= spent;
  state.ledger.energySpent += spent;
  return spent;
}

export function addEarnings(state, amount) {
  state.coins += amount;
  state.ledger.earnings += amount;
}

export function sellMultiplier(state) {
  const event = eventOn(state.season, state.day);
  if (event?.kind === 'festival') return event.name === 'Harvest Festival' ? 1.5 : 1.4;
  return 1;
}

/** Count of crops that will be ripe tomorrow, for the sleep panel's preview. */
export function readyTomorrow(state) {
  let n = 0;
  for (const plot of state.world.plots) {
    const crop = plot.crop;
    if (!crop || crop.dead) continue;
    const def = CROP_BY_ID[crop.kind];
    if (!def) continue;
    const grow = crop.grow + (crop.watered ? 1 : 0);
    if (grow >= def.days) n += 1;
  }
  return n;
}

/** Close the day: freeze the clock and open the summary the player reads before sleeping. */
export function closeDay(state) {
  if (state.phase === 'summary') return;
  state.phase = 'summary';
  state.summary = {
    day: state.day,
    season: state.season,
    earnings: state.ledger.earnings,
    energySpent: state.ledger.energySpent,
    watered: state.ledger.watered,
    harvested: state.ledger.harvested,
    eggs: state.ledger.eggs,
    coins: state.coins,
    ready: readyTomorrow(state),
  };
}

/** Sleep: grow every watered crop, collect eggs, roll the calendar, wake with full energy. */
export function sleep(state) {
  const world = state.world;
  const frost = eventOn(state.season, state.day)?.kind === 'frost';

  for (const plot of world.plots) {
    const crop = plot.crop;
    if (!crop || crop.dead) continue;
    const def = CROP_BY_ID[crop.kind];
    if (!def) continue;
    if (crop.watered && crop.grow < def.days) crop.grow += 1;
    crop.watered = false;
    if (frost && !def.hardy && !isRipe(crop)) crop.dead = true;
  }

  if (state.animals.fed) {
    state.animals.eggs += state.animals.hens;
    state.animals.fed = false;
  }

  state.day += 1;
  if (state.day > SEASON_DAYS) {
    state.day = 1;
    state.season = (state.season + 1) % SEASONS.length;
  }
  state.elapsed = 0;
  state.energy = ENERGY_MAX;
  state.ledger = { earnings: 0, energySpent: 0, watered: 0, harvested: 0, eggs: 0, spent: 0 };
  state.summary = null;
  state.phase = 'play';
  restock(state);
}

/** Refill the seed shop each morning. */
export function restock(state) {
  state.shop.stock = {
    sunroot: 12,
    emberbean: 8,
    frostbell: 6,
    moonmelon: 4,
    honeygourd: 2,
  };
}
