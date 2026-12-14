import { pick, range } from '../core/math.js?v=0.3';
import { instruments, pitches, pitchCodes, soundProfile } from '../core/audio-profile.js?v=0.3';
import { portrait } from '../ui/mascots.js?v=0.3';
import { button } from './shared.js?v=0.3';
import { selectSequence } from './sequence.js?v=0.3';

export function keyLabel(key) {
  return `${pitches[key]} · ${pitchCodes[key]}`;
}

export function keybed(keys, render) {
  return `<div class="piano" data-key-count="${keys.length}" style="--keys:${keys.length}">${keys.map(render).join('')}</div>`;
}

export default {
  id: 'sound', name: '사운드 메모리', en: 'SOUND MEMORY', type: '청각 · 순서 기억', group: 'focus', color: '#70e6df',
  description: '악기의 멜로디를 듣고 같은 순서로 연주하세요.', weight: 1.1,
  guide: '시작 전에 건반을 눌러 음을 익혀 보세요. 기억 단계가 끝나면 건반을 같은 순서로 연주하세요. 정답 입력 단계에서 누른 건반은 즉시 판정됩니다.',
  create(level, rng, { difficulty = 'normal', instrument = 'piano' } = {}) {
    const { keys, tone, gap, minimum } = soundProfile(difficulty, level);
    const length = Math.min(22, 2 + level - 1);
    const semitones = [0, 2, 4, 5, 7, 9, 11, 12];
    const target = [];
    for (let index = 0; index < length; index++) {
      const last = keys[target.at(-1)];
      const choices = range(keys.length).filter((slot) => last === undefined || Math.abs(semitones[keys[slot]] - semitones[last]) >= minimum);
      target.push(pick(choices, rng));
    }
    const beat = tone + gap;
    return { keys, count: keys.length, instrument, target, tone, beat, chosen: [],
      memory: length * beat + 240, limit: 13000 + length * 1700 };
  },
  view(round, phase, state) {
    const instrument = instruments[round.instrument];
    const keys = keybed(round.keys, (key, index) => {
      const lit = state.pressed === index || (state.visual && state.cue === index);
      const label = `<span>${pitches[key]}</span><small>${pitchCodes[key]}</small>`;
      return button(index, label, keyLabel(key), `piano-key ${lit ? 'lit' : ''} ${round.miss === index ? 'miss' : ''}`);
    });
    const answer = phase === 'fail' && state.visual ? round.target.map((index) => pitches[round.keys[index]]).join(' · ') : '';
    return `<div class="synth instrument-${round.instrument}" style="--instrument:${instrument.color}">
      <div class="synth-deck"><div class="synth-performer ${phase === 'memory' ? 'playing-track' : ''}">${portrait('music')}<span aria-hidden="true">♪</span><span aria-hidden="true">♫</span></div>
      <div class="synth-display"><span>${instrument.label} · ${state.visual ? '시각 보조' : '청각 모드'}</span><strong>${answer || `${round.chosen.length} / ${round.target.length} 음`}</strong></div></div>
      ${keys}</div>`;
  },
  key: (key, round) => /^[1-8]$/.test(key) && Number(key) <= round.count ? String(Number(key) - 1) : undefined,
  accuracy: (round) => round.chosen.length / round.target.length,
  act: selectSequence,
};
