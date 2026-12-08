import { pick, range } from '../core/math.js';
import { button, canReveal, grid, palette, verdict } from './shared.js';

export default {
  id: 'color', name: '컬러 코드', en: 'COLOR CODE', type: '색상 · 배열 기억', group: 'focus', color: '#c08cff',
  description: '사라진 색상 배열을 복원하세요.', weight: 1.17,
  guide: '색의 배열을 기억하세요. 팔레트에서 색을 고른 다음 칸을 눌러 채우세요. 모든 색을 원래 위치에 놓고 제출하면 성공이에요.',
  create(level, rng) {
    const size = Math.min(5, 2 + Math.floor((level - 1) / 4));
    const count = Math.min(8, 3 + Math.floor((level - 1) / 2));
    return { size, count, target: range(size ** 2).map(() => pick(range(count), rng)),
      chosen: Array(size ** 2).fill(null), paint: 0, memory: Math.max(1650, 4150 - level * 115),
      limit: 14000 + size ** 2 * 2400 };
  },
  view(round, phase, { symbols }) {
    const cells = (canReveal(phase) ? round.target : round.chosen).map((value, index) => {
      const item = palette[value];
      return button(`cell-${index}`, item && symbols ? item.mark : '', `${index + 1}번 칸${item ? ', ' + item.label : ''}`,
        `tile color-cell ${item ? 'painted' : ''}`, item ? `--tile:${item.color}` : '');
    });
    const swatches = palette.slice(0, round.count).map((item, index) => button(`paint-${index}`, symbols ? item.mark : '',
      item.label, `swatch ${round.paint === index ? 'active' : ''}`, `--tile:${item.color}`));
    return grid(round.size, cells, 'square-board colors-board') + `<div class="swatches">${swatches.join('')}</div>`
      + button('submit', '배열 제출', '색상 배열 제출', 'primary number-submit');
  },
  accuracy: (round) => round.target.filter((value, index) => value === round.chosen[index]).length / round.target.length,
  act(round, action) {
    if (action === 'submit') return verdict(this.accuracy(round) === 1, this.accuracy(round));
    const [kind, raw] = action.split('-');
    const index = Number(raw);
    if (kind === 'paint') round.paint = index;
    if (kind === 'cell') round.chosen[index] = round.paint;
    return { sound: 'tile' };
  },
};
