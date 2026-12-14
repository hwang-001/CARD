import { range, shuffled } from '../core/math.js?v=0.3';
import { objectGraphic, objectName, posePairs, schoolFaces } from '../ui/graphics.js?v=0.3';
import { button, canReveal, grid, verdict } from './shared.js?v=0.3';

const changes = ['remove', 'add', 'move', 'color', 'replace', 'pose', 'swap'];

export default {
  id: 'objects', name: '오브젝트 메모리', en: 'OBJECT MEMORY', type: '관찰 · 변화 기억', group: 'focus', color: '#8ee7a8',
  description: '어떤 물건이 바뀌었는지 찾아보세요.', weight: 1.05,
  guide: '물건의 위치, 모양, 색을 기억하세요. 두 번째 화면에서 달라진 모든 칸을 고르세요. 물건이 이동하면 출발 칸과 도착 칸을 모두 고르세요.',
  create(level, rng) {
    const columns = level < 4 ? 3 : 4;
    const size = level < 4 ? 6 : level < 9 ? 12 : 16;
    const positions = shuffled(range(size), rng);
    const cast = [rng() < 0.5 ? 18 : 19, rng() < 0.5 ? 20 : 21];
    const pool = [...cast, ...shuffled([22, 23, 24, 25], rng), ...shuffled(range(18), rng)];
    const before = Array(size).fill(null);
    const after = Array(size).fill(null);
    const initialCount = size - 2;
    positions.slice(0, initialCount).forEach((position, index) => {
      before[position] = { face: pool[index], changed: false };
      after[position] = before[position];
    });
    const used = positions.slice(0, initialCount);
    const empty = positions.slice(initialCount);
    const remaining = pool.slice(initialCount);
    const total = level < 5 ? 1 : level < 9 ? 2 : 3;
    let applied = 0;
    for (const change of shuffled(changes, rng)) {
      if (applied >= total) break;
      const available = change === 'color' ? used.filter((pos) => !schoolFaces.includes(after[pos].face))
        : change === 'pose' ? used.filter((pos) => posePairs.has(after[pos].face)) : used;
      const needed = change === 'swap' ? 2 : change === 'add' ? 0 : 1;
      if (available.length < needed || ((change === 'move' || change === 'add') && !empty.length)) continue;
      const [from, other] = available;
      if (change === 'remove') after[from] = null;
      if (change === 'add') after[empty.shift()] = { face: remaining.shift(), changed: false };
      if (change === 'move') {
        after[empty.shift()] = after[from];
        after[from] = null;
      }
      if (change === 'color') after[from] = { face: before[from].face, changed: true };
      if (change === 'replace') after[from] = { face: remaining.shift(), changed: false };
      if (change === 'pose') after[from] = { face: posePairs.get(after[from].face), changed: false };
      if (change === 'swap') [after[from], after[other]] = [after[other], after[from]];
      if (needed) used.splice(used.indexOf(from), 1);
      if (needed === 2) used.splice(used.indexOf(other), 1);
      applied++;
    }
    const target = range(size).filter((index) => before[index] !== after[index]);
    return { columns, before, after, target, chosen: [], memory: Math.max(1800, 4250 - level * 110),
      cover: 650, limit: 17000 + target.length * 2000 };
  },
  view(round, phase) {
    const cells = (phase === 'memory' ? round.before : round.after).map((item, index) => {
      const hidden = phase === 'cover' || phase === 'ready';
      const selected = round.chosen.includes(index);
      const answer = canReveal(phase) && phase !== 'memory' && round.target.includes(index);
      const mark = selected ? '<span class="object-check">✓</span>' : '';
      const label = hidden ? '가려진 칸' : item ? objectName(item.face) + (item.changed ? ', 다른 색조' : '') : '빈 칸';
      return button(index, (item && !hidden ? objectGraphic(item.face, item.changed) : '<span class="empty-mark">·</span>') + mark,
        `${index + 1}번, ${label}`, `tile object-cell ${selected ? 'selected' : ''} ${answer ? 'lit' : ''}`, '', selected);
    });
    return grid(round.columns, cells, 'objects-board lab-shelves') + button('submit', '달라진 칸 제출', '달라진 칸 제출', 'primary number-submit');
  },
  accuracy(round) {
    const trueCount = round.chosen.filter((index) => round.target.includes(index)).length;
    return trueCount / new Set([...round.chosen, ...round.target]).size;
  },
  act(round, action) {
    if (action === 'submit') return verdict(this.accuracy(round) === 1, this.accuracy(round));
    const index = Number(action);
    round.chosen = round.chosen.includes(index) ? round.chosen.filter((cell) => cell !== index) : [...round.chosen, index];
    return { sound: 'discover' };
  },
};
