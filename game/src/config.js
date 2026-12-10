// Shared constants: canvas size, tile grid, palette, timings and the farm's layout.
// Nothing here draws or mutates state; other modules read these values.

export const VIEW = { w: 1280, h: 720 };
export const TILE = 40;

/** One in-game day runs for 90 real seconds, from 06:00 to 24:00. */
export const DAY_SECONDS = 90;
export const CLOCK_START = 6 * 60;
export const CLOCK_END = 24 * 60;

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_DAYS = 28;
export const START_SEASON = 2;
export const START_DAY = 12;

export const ENERGY_MAX = 100;
export const ENERGY_COST = {
  till: 6,
  water: 2,
  plant: 2,
  harvest: 3,
  feed: 4,
  clear: 5,
};

export const PALETTE = {
  grass: '#86b34f',
  grassDark: '#77a445',
  grassLight: '#97c25c',
  grassTuft: '#6b9a3c',
  soil: '#8a5a33',
  soilDark: '#74471f',
  soilLight: '#a06c3f',
  soilDry: '#a97b4e',
  path: '#c9a06a',
  pathDark: '#b08a55',
  stone: '#d3c7ab',
  water: '#4f9fb8',
  waterLight: '#79c0d2',
  wood: '#a9773f',
  woodDark: '#7d5427',
  woodLight: '#c68f52',
  cream: '#f4e3bd',
  creamShade: '#e3cda0',
  roof: '#c9603f',
  roofDark: '#a3462c',
  barn: '#b8543a',
  barnDark: '#8f3d29',
  ink: '#3b2a1e',
  inkSoft: '#6b5340',
  parchment: '#f8ecd0',
  parchmentEdge: '#d8bd8c',
  gold: '#f2b134',
  goldDark: '#c98a1c',
  leaf: '#4f9a3a',
  leafDark: '#36702a',
  leafLight: '#6fbb4c',
  accent: '#e0663f',
  sky: '#ffe9b8',
  white: '#fff8e6',
};

export const FONT = {
  display: '800 30px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  title: '800 24px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  num: '800 34px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  big: '800 44px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  label: '700 16px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  body: '600 18px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  small: '600 15px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  tiny: '700 13px "Segoe UI", "Trebuchet MS", system-ui, sans-serif',
};

/** Tile rectangles for the farm's fixed structures. */
export const LAYOUT = {
  house: { x: 3, y: 3, w: 7, h: 5 },
  barn: { x: 24, y: 3, w: 7, h: 6 },
  coop: { x: 19, y: 3, w: 4, h: 4 },
  coopRun: { x: 19, y: 7, w: 6, h: 3 },
  fieldA: { x: 10, y: 10, w: 9, h: 6 },
  fieldB: { x: 36, y: 12, w: 12, h: 12 },
  pond: { x: 4, y: 18, w: 6, h: 4 },
  mainPathY: 9,
  crossPathX: 33,
};

/** Where the four screenshot cameras sit: world pixels of the view's top-left, plus zoom. */
export const CAMERAS = {
  cover: { x: 52, y: 26, zoom: 1 },
  economy: { x: 604, y: 0, zoom: 1 },
  loop: { x: 300, y: 250, zoom: 1.12 },
  scale: { x: 818, y: 170, zoom: 0.9 },
};
