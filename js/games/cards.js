import { pick, range, shuffled } from '../core/math.js?v=0.3';
import { objectCount, objectGraphic, objectName } from '../ui/graphics.js?v=0.3';
import { portrait } from '../ui/mascots.js?v=0.3';
import { button, canReveal, grid, verdict } from './shared.js?v=0.3';

const layouts = [[3, 2, 10], [4, 3, 18], [4, 4, 23], [5, 4, 28], [6, 6, 49]];
const attemptBonus = { easy: 4, normal: 2, hard: 1 };
const timeScale = { easy: 1.16, normal: 1, hard: .92, endless: .96 };

const themes = [
  [18, 19, 20, 21, 22], [20, 23, 24, 25, 3], [21, 6, 12, 0],
  [22, 9, 15, 23], [19, 5, 11, 14], [18, 7, 8, 13, 16], [20, 2, 17, 7],
];

export default {
  id: 'cards', name: '메모리 카드', en: 'MEMORY CARDS', type: '공간 · 그림 기억', group: 'memory', color: '#f29dd1',
  description: '뒤집힌 카드 속 같은 그림을 찾으세요.', weight: 1.22,
  guide: '공개된 그림을 눈여겨본 뒤 두 장씩 뒤집어서 짝을 맞추세요. 짝이 달라도 바로 하트를 잃지 않아요. 제한 시간이나 시도 횟수가 끝나기 전에 모든 짝을 찾으세요.',
  create(level, rng, { difficulty = 'normal' } = {}) {
    const [columns, rows, seconds] = layouts[Math.min(4, Math.floor((level - 1) / 3))];
    const pairs = columns * rows / 2;
    // Rotate themed motifs while keeping every face unique in a deck.
    const theme = pick(themes, rng);
    const additional = shuffled(range(objectCount).filter((face) => !theme.includes(face)), rng);
    const faces = [...shuffled(theme, rng), ...additional].slice(0, pairs);
    const extras = attemptBonus[difficulty] ?? Math.max(1, 4 - Math.floor((level - 1) / 4));
    return { columns, deck: shuffled([...faces, ...faces], rng), matched: [], open: [], moves: 0,
      errors: 0, tainted: [], cleanPairs: 0, allowance: pairs + extras,
      memory: Math.max(1950, 4600 - level * 150), limit: Math.round(seconds * timeScale[difficulty] * 1000) };
  },
  view(round, phase) {
    const cells = round.deck.map((face, index) => {
      const matched = round.matched.includes(index);
      const shown = canReveal(phase) || matched || round.open.includes(index);
      const front = objectGraphic(face);
      const label = shown ? `${index + 1}번 카드, ${objectName(face)}${matched ? ', 짝 맞춤' : ''}` : `${index + 1}번 카드`;
      return button(index, `<span class="card-rotor"><span class="card-back">${portrait('school')}</span><span class="card-front" aria-hidden="true">${front}</span></span>`, label, `flip-card ${shown ? 'flipped' : ''} ${matched ? 'matched' : ''}`);
    });
    return grid(round.columns, cells, 'cards-board') + `<div class="card-counters">
      <div><span>남은 시도</span><strong>${round.allowance - round.moves}회</strong></div>
      <div><span>맞춘 짝</span><strong>${round.matched.length / 2} / ${round.deck.length / 2}</strong></div>
      <div class="${round.errors ? '' : 'perfect-live'}"><span>PERFECT</span><strong>${round.errors ? `오답 ${round.errors}회` : '오답 없음'}</strong></div></div>`;
  },
  accuracy: (round) => round.moves ? round.matched.length / 2 / round.moves : 0,
  act(round, action) {
    const index = Number(action);
    if (round.open.length === 2 || round.open.includes(index) || round.matched.includes(index)) return;
    round.open.push(index);
    if (round.open.length === 1) return { sound: 'card' };
    round.moves++;
    const [first, second] = round.open;
    if (round.deck[first] === round.deck[second]) {
      round.matched.push(first, second);
      round.open = [];
      if (!round.tainted.includes(round.deck[first])) round.cleanPairs++;
      if (round.matched.length === round.deck.length) {
        const perfect = round.errors === 0;
        const bonus = round.cleanPairs * 12 + (perfect ? 60 : 0) + 15 * (round.allowance - round.moves);
        return { ...verdict(true, this.accuracy(round)), perfect, bonus };
      }
    } else {
      round.errors++;
      round.tainted.push(round.deck[first], round.deck[second]);
    }
    if (round.moves >= round.allowance) return verdict(false, this.accuracy(round));
    return round.open.length ? { sound: 'mismatch', clearAfter: 425 } : { sound: 'match' };
  },
};
