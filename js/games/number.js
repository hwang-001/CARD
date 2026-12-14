import { range } from '../core/math.js?v=0.3';
import { objectGraphic } from '../ui/graphics.js?v=0.3';
import { button, canReveal, grid, verdict } from './shared.js?v=0.3';

export default {
  id: 'number', name: '넘버 메모리', en: 'NUMBER MEMORY', type: '숫자 기억', group: 'memory', color: '#ffbe70',
  description: '잠깐 나타난 숫자를 똑같이 입력하세요.', weight: 0.96,
  guide: '잠시 나타나는 숫자를 자리 순서대로 외우세요. 키보드나 화면 키패드로 입력하고 제출하세요. 처음에 0이 있으면 0도 입력해야 해요.',
  create(level, rng) {
    const length = Math.min(24, level + 2);
    return { target: range(length).map(() => Math.floor(rng() * 10)).join(''), value: '',
      memory: Math.max(1700, 3700 - level * 87), limit: 9500 + length * 1600 };
  },
  view(round, phase) {
    const value = canReveal(phase) ? round.target : round.value;
    const display = value || '·'.repeat(round.target.length);
    const keys = [...'123456789', 'delete', '0', 'clear'];
    const keypad = keys.map((key) => button(key, ({ delete: '⌫', clear: '전체 삭제' })[key] ?? key,
      ({ delete: '마지막 숫자 삭제', clear: '전체 삭제' })[key] ?? key, 'key tile'));
    return `<div class="calculator"><div class="instrument-label">${objectGraphic(23)} <span>무랑이의 계산기</span></div><div class="number-display" aria-label="${value || '입력 대기'}">${display}</div>`
      + grid(3, keypad, 'keypad') + button('submit', '제출하기', '숫자 제출', 'primary number-submit') + '</div>';
  },
  key(key) {
    return /^\d$/.test(key) ? key : ({ Backspace: 'delete', Delete: 'clear', Enter: 'submit' })[key];
  },
  accuracy: (round) => [...round.target].filter((digit, index) => digit === round.value[index]).length / round.target.length,
  act(round, action) {
    if (action === 'submit') return { ...verdict(round.value === round.target, this.accuracy(round)), sound: 'submit' };
    if (action === 'clear') round.value = '';
    else if (action === 'delete') round.value = round.value.slice(0, -1);
    else if (round.value.length < round.target.length) round.value += action;
    return { sound: 'keypad' };
  },
};
