export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const pick = (array, rng = Math.random) => array[Math.floor(rng() * array.length)];
export const range = (length) => Array.from({ length }, (_, index) => index);

export function shuffled(array, rng = Math.random) {
  const result = [...array];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(rng() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export const difficulties = {
  easy: { name: '쉬움', start: 1, finish: 12, time: 1.28, points: 0.85 },
  normal: { name: '보통', start: 1, finish: 22, time: 1, points: 1 },
  hard: { name: '어려움', start: 4, finish: 26, time: 0.88, points: 1.3 },
  endless: { name: '무한 모드', start: 1, finish: Infinity, time: 0.96, points: 1.12 },
};

export function roundPoints({ level, difficulty, accuracy, elapsed, limit, combo, weight }) {
  const speed = Math.max(0, 1 - elapsed / limit);
  return Math.round((100 + 32 * level) * weight * difficulties[difficulty].points
    * (0.5 + 0.5 * accuracy) * (1 + 0.25 * speed) * (1 + Math.min(combo - 1, 19) * 0.055));
}
