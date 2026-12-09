import { pick, range } from '../core/math.js?v=0.2';
import { objectGraphic, objectName } from '../ui/graphics.js?v=0.2';
import { button, grid, palette, verdict } from './shared.js?v=0.2';

export function makeSequence(level, rng, sound = false) {
  const count = level >= 10 ? 8 : level >= 5 ? 6 : 4;
  const length = Math.min(22, (sound ? 2 : 3) + level - 1);
  const target = range(length).map(() => pick(range(count), rng));
  const beat = Math.max(285, 690 - level * 24);
  return { count, target, chosen: [], beat, memory: length * beat + 320, limit: 13000 + length * 1700 };
}

export function selectSequence(round, action) {
  const index = Number(action);
  if (round.target[round.chosen.length] !== index) {
    round.miss = index;
    return { ...verdict(false, round.chosen.length / round.target.length), note: index };
  }
  round.chosen.push(index);
  return round.chosen.length === round.target.length
    ? { ...verdict(true), note: index } : { note: index };
}

const faces = [18, 20, 19, 21, 22, 23, 24, 25];

export default {
  id: 'sequence', name: '시퀀스 마스터', en: 'SEQUENCE MASTER', type: '순서 기억', group: 'memory', color: '#6bf0bb',
  description: '빛의 순서를 그대로 따라가세요.', weight: 1.06,
  guide: '마스코트와 학교 물건 버튼이 켜지는 순서를 기억하세요. 입력 단계에서 같은 순서로 누르면 성공해요. 한 번이라도 순서가 다르면 실패해요.',
  create: (level, rng) => makeSequence(level, rng),
  view(round, phase, state) {
    const cells = range(round.count).map((index) => {
      const item = palette[index];
      const lit = state.cue === index || state.pressed === index;
      return button(index, `<span class="sequence-art">${objectGraphic(faces[index])}</span><span class="sequence-mark">${item.mark}</span>`, objectName(faces[index]), `tile sequence-tile ${lit ? 'lit' : ''} ${round.miss === index ? 'miss' : ''}`, `--tile:${item.color}`);
    });
    const progress = `<div class="sequence-progress">${round.target.map((value, index) => phase === 'fail'
      ? `<span class="sequence-answer" style="color:${palette[value].color}">${objectGraphic(faces[value])}</span>`
      : `<span class="${index < round.chosen.length ? 'filled' : ''}">•</span>`).join('')}</div>`;
    return grid(round.count === 4 ? 2 : 4, cells, 'sequence-board') + progress;
  },
  accuracy: (round) => round.chosen.length / round.target.length,
  act: selectSequence,
};
