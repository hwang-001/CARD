import { range, shuffled } from '../core/math.js?v=0.3';
import { mascotName, portrait } from '../ui/mascots.js?v=0.3';
import { button, canReveal, grid, verdict } from './shared.js?v=0.3';

export const directions = {
  up: [0, -1, '↑', '위'], left: [-1, 0, '←', '왼쪽'],
  down: [0, 1, '↓', '아래'], right: [1, 0, '→', '오른쪽'],
};

export function adjacent(index, direction, size) {
  const [dx, dy] = directions[direction];
  const x = index % size + dx;
  const y = Math.floor(index / size) + dy;
  return x < 0 || y < 0 || x >= size || y >= size ? -1 : y * size + x;
}

function makeTrail(size, length, rng) {
  const cells = range(size ** 2);
  const keys = Object.keys(directions);
  // A bounded self-avoiding walk, with a guaranteed fallback if a walk gets trapped.
  for (let attempt = 0; attempt < 32; attempt++) {
    const trail = shuffled(cells, rng).slice(0, 1);
    while (trail.length < length) {
      const next = shuffled(keys, rng).map((key) => adjacent(trail.at(-1), key, size))
        .find((cell) => cell !== -1 && !trail.includes(cell));
      if (next === undefined) break;
      trail.push(next);
    }
    if (trail.length === length) return trail;
  }
  return cells.map((index) => Math.floor(index / size) % 2
    ? Math.floor(index / size) * size + size - 1 - index % size : index).slice(0, length);
}

export default {
  id: 'maze', name: '메모리 미로', en: 'MEMORY MAZE', type: '공간 · 경로 기억', group: 'focus', color: '#79c3ff',
  description: '기억한 길을 따라 세랑이 또는 무랑이를 이동시키세요.', weight: 1.13,
  guide: '빛나는 길을 기억한 뒤 처음부터 그대로 따라가세요. 방향키, WASD, 화면 화살표, 또는 지도 위 스와이프로 이동할 수 있어요. 길을 벗어나면 실패예요.',
  create(level, rng, { mazeActor = 'serang' } = {}) {
    const size = [4, 5, 6, 8][Math.min(3, Math.floor((level - 1) / 3))];
    const trail = makeTrail(size, Math.min(size ** 2 - 2, 4 + level, 30), rng);
    const walls = shuffled(range(size ** 2).filter((cell) => !trail.includes(cell)), rng)
      .slice(0, Math.min(12, Math.max(0, level - 4)));
    return { size, trail, walls, actor: mazeActor, step: 0, position: trail[0], facing: 'right',
      memory: Math.max(2100, 4300 - level * 115), limit: 12000 + trail.length * 2000 };
  },
  view(round, phase) {
    const cells = range(round.size ** 2).map((index) => {
      const order = round.trail.indexOf(index);
      const lit = canReveal(phase) && order !== -1;
      const goal = index === round.trail.at(-1);
      const wall = round.walls.includes(index);
      const origin = index === round.trail[0];
      const walked = phase !== 'memory' && order >= 0 && order < round.step;
      const label = goal ? '도착점' : wall ? '장애물' : origin ? '출발점' : lit ? `경로 ${order + 1}` : '';
      let mark = lit ? order + 1 : '';
      if (origin) mark = '<span class="maze-origin" aria-hidden="true"></span>';
      if (walked && !origin) mark = '<span class="footprint" aria-hidden="true"></span>';
      if (goal) mark = portrait('school', 'maze-crest');
      if (wall) mark = '';
      return `<div class="tile maze-cell ${lit ? 'lit' : ''} ${wall ? 'wall' : ''} ${goal ? 'goal' : ''}"${label ? ` aria-label="${label}"` : ''}>${mark}</div>`;
    });
    const position = round.position;
    const player = `<div class="maze-actor ${round.facing}" role="img" aria-label="${mascotName(round.actor)}"
      data-position="${position}" style="--x:${position % round.size};--y:${Math.floor(position / round.size)}">${portrait(round.actor, 'maze-player')}</div>`;
    const controls = Object.entries(directions).map(([key, [, , arrow, label]]) =>
      button(key, arrow, label, `tile direction ${key}`));
    return `<div class="maze-frame" style="--maze-size:${round.size}">${grid(round.size, cells, 'maze-board')}${player}</div>` + `<div class="dpad">${controls.join('')}</div>`;
  },
  key(key) {
    return ({ ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
      w: 'up', a: 'left', s: 'down', d: 'right' })[key] ?? ({ W: 'up', A: 'left', S: 'down', D: 'right' })[key];
  },
  accuracy: (round) => round.step / (round.trail.length - 1),
  act(round, action) {
    const next = adjacent(round.position, action, round.size);
    round.facing = action;
    if (next !== round.trail[round.step + 1]) return { ...verdict(false, this.accuracy(round)), sound: 'path' };
    round.step++;
    round.position = next;
    return round.step === round.trail.length - 1 ? verdict(true) : { sound: 'step' };
  },
};
