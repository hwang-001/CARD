import { mascotName, portrait } from './mascots.js?v=0.3';

const paths = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-8h6v8"/>',
  games: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  trophy: '<path d="M8 21h8m-4-5v5M7 4h10v7a5 5 0 0 1-10 0zM7 6H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/>',
  chart: '<path d="M4 20h16M6 16v-4m6 4V5m6 11V9"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m9 3-.6 2.2-2 .9-2-.9-2 3.5L4 10.4v2.3l-1.6 1.6 2 3.5 2.2-.6 1.9 1 .5 2.8h4l.7-2.7 2-1 2.1.6 2-3.5-1.6-1.7v-2.3L20 8.7l-2-3.5-2 .9-2-.9L13 3z"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
  play: '<path fill="currentColor" stroke="none" d="M8 4.8a1 1 0 0 0-1.5.9v12.6a1 1 0 0 0 1.5.9l10-6.3a1 1 0 0 0 0-1.7z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6 6-6-6 6-6"/>',
  spark: '<path d="M12 2c0 7-3 10-10 10 7 0 10 3 10 10 0-7 3-10 10-10-7 0-10-3-10-10Z"/>',
  heart: '<path fill="currentColor" stroke="none" d="M12 21 3.6 13C-2 7.7 5 1 9.7 5.2L12 7l2.3-1.8C19 1 26 7.7 20.4 13Z"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  reset: '<path d="M3 5v6h6M4 11a8 8 0 1 1 1 6"/>' ,
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8c-.7.4-1 1-1 2.2m0 2.7h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
};

export function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

const objects = [
  ['사과', '<path fill="#fa7790" d="M32 23c-13-12-26 3-20 19 5 17 14 17 20 13 6 4 15 4 20-13 6-16-7-31-20-19Z"/><path d="M32 23q-2-9 5-15" fill="none"/><path fill="#94e3b8" d="M34 16q11 1 15-10-10 0-15 10Z"/>'],
  ['로켓', '<path fill="#9bafff" d="M32 7q-17 12-14 34l14 9 14-9q3-22-14-34Z"/><path fill="#ff9875" d="M18 30 10 40v12l11-7m25-15 8 10v12l-11-7M27 51l5 9 5-9"/><circle cx="32" cy="28" r="6" fill="#eafffc"/>'],
  ['보석', '<path fill="#ab86f8" d="m8 23 10-12h28l10 12-24 32Z"/><path d="m8 23 48 0M18 11l5 12 9 32 9-32 5-12" fill="none"/>'],
  ['책', '<path fill="#66d9bc" d="M8 15q12-6 24 2 12-8 24-2v33q-12-6-24 3-12-9-24-3Z"/><path d="M32 17v33m-16-24 9 2m14 0 9-2m-32 8 9 2m14 0 9-2" fill="none"/>'],
  ['토끼', '<path fill="#f5b7d5" d="M18 29Q9 6 19 7q8 0 12 20 1-19 11-20 10-1 4 22 11 7 10 14-1 13-24 13T8 43q-1-7 10-14Z"/><path d="M23 40v2m18-2v2m-11 4 2 2 2-2" fill="none"/>'],
  ['음표', '<path fill="#80ddf5" d="M27 15v25c-7-3-17 1-17 8 0 6 7 9 14 7 6-2 9-6 9-12V25l17-4v13c-7-3-14 1-14 8 0 6 7 8 13 6 6-2 8-6 8-11V8Z"/>'],
  ['배', '<path fill="#d4ed79" d="M32 15c-8 0-10 7-10 13-12 8-16 20-8 26 8 7 29 7 36-1 8-8 2-19-9-26 0-5-2-12-9-12Z"/><path d="M32 15q-1-8 4-11" fill="none"/>'],
  ['별', '<path fill="#fed376" d="m32 6 8 17 19 3-14 13 3 19-16-9-16 9 3-19L5 26l19-3Z"/>'],
  ['행성', '<circle fill="#828af5" cx="32" cy="32" r="19"/><ellipse fill="none" cx="32" cy="32" rx="30" ry="8" transform="rotate(-25 32 32)"/>'],
  ['연필', '<path fill="#ffce74" d="m12 43 29-31q4-4 8 0l4 4q4 4 0 8L23 54 8 59z"/><path d="m35 18 12 12M12 43l11 11" fill="none"/>'],
  ['강아지', '<path fill="#d79d74" d="M14 15q-10 0-10 21 0 10 11 10m35-31q10 0 10 21 0 10-11 10"/><path fill="#f2c896" d="M32 12q20 0 20 23 0 20-20 20T12 35q0-23 20-23Z"/><path d="M23 31v3m18-3v3m-13 7q4 6 8 0z" fill="none"/>'],
  ['기타', '<path fill="#eab87c" d="M35 26 52 7l6 5-19 19c3 6-1 11-7 12-2 12-12 16-20 9-9-8-5-18 6-21 1-8 10-11 17-5Z"/><circle cx="25" cy="38" r="5" fill="#343451"/><path d="m18 46 7-8L51 11" fill="none"/>'],
  ['포도', '<path d="M32 19q0-8 9-12" fill="none"/><g fill="#cb9afd"><circle cx="23" cy="24" r="8"/><circle cx="40" cy="24" r="8"/><circle cx="19" cy="37" r="8"/><circle cx="32" cy="39" r="8"/><circle cx="45" cy="37" r="8"/><circle cx="32" cy="51" r="8"/></g>'],
  ['토성 탐사선', '<path fill="#83dde7" d="M13 31q8-22 19-22 11 0 19 22m-44 3q3-7 25-7t25 7q-4 12-25 12T7 34Z"/><path d="m23 49-4 8m22-8 4 8" fill="none"/>'],
  ['종', '<path fill="#ffd289" d="M15 46c5-4 6-10 6-19 0-17 22-17 22 0 0 9 1 15 6 19z"/><path d="M28 52q4 9 8 0M32 13V7" fill="none"/>'],
  ['가방', '<path fill="#88a9fd" d="M13 29q0-13 19-13t19 13v25H13Z"/><path d="M26 16q-2-13 6-13t6 13" fill="none"/><rect x="21" y="35" width="22" height="13" rx="3" fill="#bdceff"/>'],
  ['달', '<path fill="#ffe3a8" d="M45 7C21 0 5 17 9 37c3 19 26 25 44 12C33 54 19 18 45 7Z"/>'],
  ['조개', '<path fill="#f0a0ad" d="M23 52C1 39 4 15 20 16c4-11 16-11 23 0 16-1 22 23-2 36z"/><path d="m20 16 10 34m13-34L34 50" fill="none"/>'],
  ['세랑이 환호', 'cheer'],
  ['세랑이 음악', 'music'],
  ['무랑이', 'murang'],
  ['무랑이 응원', 'heart'],
  ['학교 로고', 'school'],
  ['계산기', '<rect x="14" y="6" width="36" height="52" rx="7" fill="#8cbde3"/><rect x="20" y="13" width="24" height="12" rx="3" fill="#d8f1dc"/><path d="M23 33h2m7 0h2m7 0h2M23 40h2m7 0h2m7 0h2M23 47h2m7 0h2m7 0h2" stroke-width="4"/>'],
  ['동전', '<ellipse cx="29" cy="41" rx="22" ry="14" fill="#D18C3C"/><ellipse cx="35" cy="27" rx="21" ry="18" fill="#FFD081"/><path d="m30 20 2 12 4-6 4 6 2-12m-16 5h20" fill="none"/>'],
  ['장부', '<rect x="11" y="8" width="43" height="49" rx="6" fill="#80cdb1"/><path d="M21 8v49m8-37h16m-16 10h16m-16 10h16" fill="none"/>'],
];

export function objectGraphic(index, changed = false) {
  const [, image] = objects[index];
  if (!image.startsWith('<')) return portrait(image, 'object-art');
  return `<svg class="object-art${changed ? ' recolor' : ''}" viewBox="0 0 64 64" stroke="#1c2340" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${image}</svg>`;
}
export const objectName = (index) => objects[index][0];
export const objectCount = objects.length;

export const schoolFaces = [18, 19, 20, 21, 22, 23, 24, 25];
export const posePairs = new Map([[18, 19], [19, 18], [20, 21], [21, 20]]);
