import { instruments } from './audio-profile.js?v=0.3';

export const KEY = 'hanse-memory-arcade';
export const defaults = { sound: true, effects: 0.65, music: 0.24, notes: true, instrumentVolume: 0.7, instrument: 'piano',
  reduced: false, shake: true, symbols: true, visual: false, mazeActor: 'serang', gridMode: 'classic', colorMode: 'color' };

export const selections = {
  instrument: instruments,
  mazeActor: { serang: '세랑이', murang: '무랑이' },
  gridMode: { classic: '클래식', mix: '마스코트 혼합' },
  colorMode: { color: '색상', pattern: '캐릭터 패턴' },
};

const fresh = () => ({ version: 1, settings: { ...defaults }, tutorials: {}, games: {}, recent: [] });
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const summary = () => ({ best: 0, level: 0, plays: 0, time: 0, accuracy: 0, combo: 0, modes: {}, history: [] });
const number = (value) => Number.isFinite(value) && value >= 0 ? value : 0;

export function load(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (!isObject(saved) || saved.version !== 1) return fresh();
    const base = fresh();
    for (const [key, value] of Object.entries(defaults)) {
      const old = saved.settings?.[key];
      if (typeof value === 'boolean' && typeof old === 'boolean') base.settings[key] = old;
      if (typeof value === 'string' && Object.hasOwn(selections[key], old)) base.settings[key] = old;
      if (typeof value === 'number' && Number.isFinite(old) && old >= 0 && old <= 1) base.settings[key] = old;
    }
    if (isObject(saved.tutorials)) base.tutorials = saved.tutorials;
    for (const [id, game] of Object.entries(isObject(saved.games) ? saved.games : {})) {
      if (!isObject(game) || !/^(grid|sequence|cards|number|maze|objects|color|sound)$/.test(id)) continue;
      const entry = summary();
      for (const key of ['best', 'level', 'plays', 'time', 'accuracy', 'combo']) entry[key] = number(game[key]);
      if (isObject(game.modes)) {
        for (const [mode, stats] of Object.entries(game.modes)) {
          const [difficulty, ...rest] = mode.split(':');
          const variants = { sound: ['visual', 'audio', 'visual:v3', 'audio:v3'], cards: ['v3'], grid: ['mix'], color: ['pattern'] };
          const validMode = /^(easy|normal|hard|endless)$/.test(difficulty)
            && (!rest.length || variants[id]?.includes(rest.join(':')));
          if (isObject(stats) && validMode) {
            entry.modes[mode] = { best: number(stats.best), level: number(stats.level) };
          }
        }
      }
      if (Array.isArray(game.history)) entry.history = game.history.filter(Number.isFinite).slice(-24);
      base.games[id] = entry;
    }
    base.recent = Array.isArray(saved.recent) ? saved.recent.filter((run) =>
      isObject(run) && Object.hasOwn(base.games, run.id) && Number.isFinite(run.score) && Number.isFinite(run.date)).slice(0, 30) : [];
    return base;
  } catch {
    return fresh();
  }
}

export function getStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export function save(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetRecords(state) {
  state.games = {};
  state.recent = [];
}

export function modeKey(difficulty, id, visual, options = {}) {
  if (id === 'sound') return `${difficulty}:${visual ? 'visual' : 'audio'}:v3`;
  if (id === 'cards') return `${difficulty}:v3`;
  if (id === 'grid' && options.gridMode === 'mix') return `${difficulty}:mix`;
  if (id === 'color' && options.colorMode === 'pattern') return `${difficulty}:pattern`;
  return difficulty;
}

export function record(state, run) {
  const entry = state.games[run.id] ??= summary();
  const mode = entry.modes[run.mode] ??= { best: 0, level: 0 };
  const high = run.score > mode.best;
  mode.best = Math.max(mode.best, run.score);
  mode.level = Math.max(mode.level, run.level);
  entry.best = Math.max(entry.best, run.score);
  entry.level = Math.max(entry.level, run.level);
  entry.plays++;
  entry.time += run.time;
  entry.accuracy += run.accuracy;
  entry.combo = Math.max(entry.combo, run.combo);
  entry.history = [...entry.history, run.score].slice(-24);
  state.recent = [{ ...run, date: Date.now() }, ...state.recent].slice(0, 30);
  return high;
}
