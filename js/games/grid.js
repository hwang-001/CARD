import { range, shuffled } from '../core/math.js';
import { button, canReveal, grid, verdict } from './shared.js';

export default {
  id: 'grid', name: '메모리 그리드', en: 'MEMORY GRID', type: '시각 · 위치 기억', group: 'memory', color: '#9b91ff',
  description: '빛났던 타일의 위치를 기억하세요.', weight: 1,
  guide: '불이 켜졌던 칸을 전부 찾으세요. 순서는 상관없어요. 다른 칸을 누르거나 시간이 끝나면 하트가 하나 줄어요.',
  create(level, rng) {
    const size = Math.min(7, 3 + Math.floor((level - 1) / 3));
    const target = shuffled(range(size ** 2), rng).slice(0, Math.min(size ** 2 - 2, 3 + level - 1, 18));
    return { size, target, chosen: [], memory: Math.max(1300, 2900 - level * 95), limit: 17000 + target.length * 900 };
  },
  view(round, phase) {
    return grid(round.size, range(round.size ** 2).map((index) => {
      const lit = round.target.includes(index) && canReveal(phase);
      const selected = round.chosen.includes(index);
      return button(index, selected ? '✓' : '', `${Math.floor(index / round.size) + 1}행 ${index % round.size + 1}열`, `tile ${lit ? 'lit' : ''} ${selected ? 'selected' : ''} ${round.miss === index ? 'miss' : ''}`);
    }), 'square-board');
  },
  accuracy: (round) => round.chosen.length / round.target.length,
  act(round, action) {
    const index = Number(action);
    if (round.chosen.includes(index)) return;
    if (!round.target.includes(index)) {
      round.miss = index;
      return verdict(false, this.accuracy(round));
    }
    round.chosen.push(index);
    if (round.chosen.length === round.target.length) return verdict(true);
    return { sound: 'tile' };
  },
};
