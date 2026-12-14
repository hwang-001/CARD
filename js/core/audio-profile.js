export const instruments = {
  piano: { label: '어쿠스틱 피아노', color: '#a9e6ce' },
  xylophone: { label: '실로폰', color: '#ffd08a' },
  marimba: { label: '마림바', color: '#f0a98f' },
  guitar: { label: '어쿠스틱 기타', color: '#ffba87' },
  'music-box': { label: '오르골', color: '#d3b2ff' },
  bells: { label: '벨 · 글로켄슈필', color: '#8ad9f4' },
};

export const pitches = ['도', '레', '미', '파', '솔', '라', '시', '높은 도'];
export const pitchCodes = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];

const soundLevels = {
  easy: { keys: [0, 2, 4, 7], tone: 650, gap: 300, minimum: 4 },
  normal: { keys: [0, 1, 2, 4, 5, 7], tone: 500, gap: 250, minimum: 1 },
  hard: { keys: [0, 1, 2, 3, 4, 5, 6, 7], tone: 400, gap: 200, minimum: 0 },
  endless: { keys: [0, 1, 2, 4, 5, 7], tone: 520, gap: 265, minimum: 2 },
};

export function soundProfile(difficulty, level = 1) {
  const { keys, tone, gap, minimum } = soundLevels[difficulty] ?? soundLevels.normal;
  const progress = Math.max(0, level - (difficulty === 'hard' ? 4 : 1));
  return {
    keys: difficulty === 'endless' && level >= 6 ? soundLevels.hard.keys : keys,
    tone: Math.max(310, tone - progress * 9),
    gap: Math.max(155, gap - progress * 5),
    minimum,
  };
}
