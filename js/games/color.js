import { pick, range } from '../core/math.js?v=0.3';
import { mascotName, patterns, portrait } from '../ui/mascots.js?v=0.3';
import { button, canReveal, grid, verdict } from './shared.js?v=0.3';

const palette = [
  ['#f3934f', '오렌지', '✦'], ['#fff0d6', '아이보리', '●'], ['#246b53', '딥 그린', '■'],
  ['#88caf7', '스카이블루', '◆'], ['#ffd366', '골드', '▲'], ['#c691ed', '라벤더', '✚'],
  ['#f38eac', '코랄', '◎'], ['#727df4', '인디고', '⬟'],
].map(([color, label, mark]) => ({ color, label, mark }));

const tokens = ['#6c3c2d', '#335371', '#254e46', '#56426f', '#664653'].map((color, index) => ({
  color, label: mascotName(patterns[index]), art: patterns[index],
}));

export default {
  id: 'color', name: '컬러 코드', en: 'COLOR CODE', type: '색상 · 배열 기억', group: 'focus', color: '#c08cff',
  description: '사라진 색상 배열을 복원하세요.', weight: 1.17,
  guide: '색이나 그림의 배열을 기억하세요. 팔레트에서 하나씩 고른 뒤 알맞은 칸을 채우고 배열을 제출하세요.',
  create(level, rng, { colorMode } = {}) {
    const pattern = colorMode === 'pattern';
    const size = Math.min(pattern ? 4 : 5, 2 + Math.floor((level - 1) / 4));
    const count = Math.min(pattern ? tokens.length : palette.length, 3 + Math.floor((level - 1) / 2));
    return { size, count, pattern, target: range(size ** 2).map(() => pick(range(count), rng)),
      chosen: Array(size ** 2).fill(null), paint: 0, memory: Math.max(1650, 4150 - level * 115),
      limit: 14000 + size ** 2 * 2400 };
  },
  view(round, phase, { symbols }) {
    const choices = round.pattern ? tokens : palette;
    const face = (item) => item?.art ? portrait(item.art) : symbols ? item?.mark ?? '' : '';
    const cells = (canReveal(phase) ? round.target : round.chosen).map((value, index) => {
      const item = choices[value];
      return button(`cell-${index}`, face(item), `${index + 1}번 칸${item ? ', ' + item.label : ''}`,
        `tile color-cell ${item ? 'painted' : ''}`, item ? `--tile:${item.color}` : '');
    });
    const swatches = choices.slice(0, round.count).map((item, index) => button(`paint-${index}`, face(item),
      item.label, `swatch ${round.paint === index ? 'active' : ''}`, `--tile:${item.color}`, round.paint === index));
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
    return { sound: kind === 'paint' ? 'color' : 'paint' };
  },
};
