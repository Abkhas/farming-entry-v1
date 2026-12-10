// Money: seed prices, the sell bin, chicken feed and the upgrade ledger. Every number
// the shop shows comes from here, so the trade-offs on screen match the simulation.

import { CROP_BY_ID, CROPS, profitPerDay } from './crops.js';
import { addEarnings, eventOn, sellMultiplier } from './daycycle.js';

export const EGG_PRICE = 14;
export const FEED_COST = 15;

export const UPGRADES = [
  {
    id: 'meadow',
    name: 'South Meadow Deed',
    cost: 600,
    blurb: '12x12 tilled land beyond the fence',
    tag: 'LAND',
  },
  {
    id: 'copperCan',
    name: 'Copper Watering Can',
    cost: 250,
    blurb: 'Waters 3 tiles in one swing',
    tag: 'TOOL',
  },
  {
    id: 'nestBox',
    name: 'Nest Box Row',
    cost: 180,
    blurb: '+1 hen, +1 egg a day',
    tag: 'ANIMAL',
  },
  {
    id: 'greenhouse',
    name: 'Glasshouse Frame',
    cost: 1500,
    blurb: 'Winter planting, 8 plots',
    tag: 'NEXT',
  },
];

export function seedPrice(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return 0;
  const fair = eventOn(state.season, state.day);
  return Math.round(crop.seed * (fair?.name === 'Seed Fair' ? 0.75 : 1));
}

export function sellPrice(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return 0;
  return Math.round(crop.sell * sellMultiplier(state));
}

export function buySeed(state, cropId, qty = 1) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return false;
  const price = seedPrice(state, cropId);
  const stock = state.shop.stock[cropId] ?? 0;
  if (stock < qty || state.coins < price * qty) return false;
  state.coins -= price * qty;
  state.ledger.spent += price * qty;
  state.shop.stock[cropId] = stock - qty;
  state.inventory.seeds[cropId] = (state.inventory.seeds[cropId] ?? 0) + qty;
  return true;
}

/** Sell every harvested good and every egg at once, at today's price. */
export function sellAll(state) {
  let total = 0;
  for (const crop of CROPS) {
    const n = state.inventory.produce[crop.id] ?? 0;
    if (n <= 0) continue;
    total += sellPrice(state, crop.id) * n;
    state.inventory.produce[crop.id] = 0;
  }
  total += state.animals.eggs * EGG_PRICE;
  state.animals.eggs = 0;
  if (total > 0) addEarnings(state, total);
  return total;
}

export function feedHens(state) {
  if (state.animals.fed || state.coins < FEED_COST) return false;
  state.coins -= FEED_COST;
  state.ledger.spent += FEED_COST;
  state.animals.fed = true;
  return true;
}

export function upgradeOwned(state, id) {
  return state.upgrades[id] === true;
}

export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || state.upgrades[id]) return false;
  if (id === 'greenhouse') return false;
  if (state.coins < up.cost) return false;
  state.coins -= up.cost;
  state.ledger.spent += up.cost;
  state.upgrades[id] = true;
  if (id === 'nestBox') state.animals.hens += 1;
  return true;
}

/** The shop's sort key: coins earned per day of a seed's life. */
export function cropRows(state) {
  return CROPS.map((crop) => ({
    crop,
    price: seedPrice(state, crop.id),
    sell: sellPrice(state, crop.id),
    perDay: profitPerDay(crop),
    stock: state.shop.stock[crop.id] ?? 0,
  }));
}
