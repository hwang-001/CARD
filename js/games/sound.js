import { range } from '../core/math.js?v=0.2';
import { portrait } from '../ui/mascots.js?v=0.2';
import { button } from './shared.js?v=0.2';
import { makeSequence, selectSequence } from './sequence.js?v=0.2';

const notes = ['도', '레', '미', '파', '솔', '라', '시', '높은 도'];

export default {
  id: 'sound', name: '사운드 메모리', en: 'SOUND MEMORY', type: '청각 · 순서 기억', group: 'focus', color: '#70e6df',
  description: '들려오는 멜로디를 다시 연주하세요.', weight: 1.1,
  guide: '멜로디가 재생되면 음의 순서를 기억하세요. 건반을 같은 순서로 눌러 연주하세요. 시각 보조를 켜면 연주 중 건반이 함께 표시돼요.',
  create: (level, rng) => makeSequence(level, rng, true),
  view(round, phase, state) {
    const keys = range(round.count).map((index) => {
      const lit = state.pressed === index || (state.visual && state.cue === index);
      return button(index, `<span>${notes[index]}</span>`, notes[index], `piano-key ${lit ? 'lit' : ''} ${round.miss === index ? 'miss' : ''}`);
    });
    const answer = phase === 'fail' && state.visual ? round.target.map((index) => notes[index]).join(' · ') : '';
    return `<div class="synth">
      <div class="synth-deck"><div class="synth-performer ${phase === 'memory' ? 'playing-track' : ''}">${portrait('music')}<span aria-hidden="true">♪</span><span aria-hidden="true">♫</span></div>
      <div class="synth-display"><span>${state.visual ? '시각 보조' : '청각 모드'}</span><strong>${answer || `${round.chosen.length} / ${round.target.length} 음`}</strong></div></div>
      <div class="piano" style="--keys:${round.count}">${keys.join('')}</div></div>`;
  },
  key: (key, round) => /^[1-8]$/.test(key) && Number(key) <= round.count ? String(Number(key) - 1) : undefined,
  accuracy: (round) => round.chosen.length / round.target.length,
  act: selectSequence,
};
