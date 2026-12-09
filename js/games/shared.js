export const palette = [
  { color: '#ff6e93', label: '분홍', mark: '●' },
  { color: '#68e4be', label: '민트', mark: '✦' },
  { color: '#ffd36b', label: '노랑', mark: '▲' },
  { color: '#8298ff', label: '파랑', mark: '■' },
  { color: '#cc8cff', label: '보라', mark: '◆' },
  { color: '#ff9a59', label: '주황', mark: '✚' },
  { color: '#79dfff', label: '하늘', mark: '⬟' },
  { color: '#f8efd9', label: '크림', mark: '◎' },
];

export function button(action, content, label, classes = '', style = '', pressed) {
  return `<button type="button" class="${classes}" data-act="${action}" aria-label="${label}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}${style ? ` style="${style}"` : ''}>${content}</button>`;
}

export function grid(columns, cells, classes = '') {
  return `<div class="game-grid ${classes}" style="--cols:${columns}">${cells.join('')}</div>`;
}

export const canReveal = (phase) => phase === 'memory' || phase === 'fail';
export const verdict = (success, accuracy = Number(success)) => ({ result: success ? 'success' : 'fail', accuracy });
