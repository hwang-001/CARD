import { pick, range, shuffled } from '../core/math.js?v=0.3';
import { mascotName, portrait } from '../ui/mascots.js?v=0.3';
import { button, canReveal, grid, verdict } from './shared.js?v=0.3';

const mascots = ['cheer', 'murang'];

export default {
  id: 'grid', name: '메모리 그리드', en: 'MEMORY GRID', type: '시각 · 위치 기억', group: 'memory', color: '#b6a2ff',
  description: '빛이 켜졌던 칸이나 마스코트가 숨은 칸을 찾으세요.', weight: 1,
  guide: '빛난 칸이나 마스코트가 나온 칸을 기억하세요. 마스코트 혼합 모드의 레벨 7부터는 마스코트를 고른 다음 알맞은 칸을 눌러야 해요.',
  create(level, rng, { gridMode } = {}) {
    const size = Math.min(7, 3 + Math.floor((level - 1) / 3));
    const target = shuffled(range(size ** 2), rng).slice(0, Math.min(size ** 2 - 2, 3 + level - 1, 18));
    const casts = gridMode === 'mix' && (level >= 7 || rng() < 0.72)
      ? Object.fromEntries(target.map((index, i) => [index, i < 2 ? mascots[i] : pick(mascots, rng)])) : null;
    return { size, target, casts, identity: Boolean(casts && level >= 7), paint: mascots[0], chosen: [],
      memory: Math.max(1300, 2900 - level * 95) + (casts && level >= 7 ? 650 : 0), limit: 17000 + target.length * 900 };
  },
  view(round, phase) {
    const revealed = canReveal(phase);
    const cells = range(round.size ** 2).map((index) => {
      const lit = round.target.includes(index) && revealed;
      const selected = round.chosen.includes(index);
      const actor = round.casts?.[index];
      const showActor = actor && (lit || selected);
      const name = `${Math.floor(index / round.size) + 1}행 ${index % round.size + 1}열`;
      return button(index, showActor ? portrait(actor) : selected ? '✓' : '',
        showActor ? `${name}, ${mascotName(actor)}` : name,
        `tile ${lit ? 'lit' : ''} ${selected ? 'selected' : ''} ${round.miss === index ? 'miss' : ''}`);
    });
    const picker = round.identity ? `<div class="token-picker">${mascots.map((id) =>
      button(`actor-${id}`, portrait(id) + `<span>${id === 'cheer' ? '세랑이' : '무랑이'}</span>`, mascotName(id), `token-choice ${round.paint === id ? 'active' : ''}`, '', round.paint === id)).join('')}</div>` : '';
    return grid(round.size, cells, 'square-board search-board') + picker;
  },
  accuracy: (round) => round.chosen.length / round.target.length,
  act(round, action) {
    if (round.identity && action.startsWith('actor-')) {
      round.paint = action.slice(6);
      return { sound: 'actor' };
    }
    const index = Number(action);
    if (round.chosen.includes(index)) return;
    if (!round.target.includes(index) || (round.identity && round.casts[index] !== round.paint)) {
      round.miss = index;
      return verdict(false, this.accuracy(round));
    }
    round.chosen.push(index);
    if (round.chosen.length === round.target.length) return verdict(true);
    return { sound: 'tile' };
  },
};
