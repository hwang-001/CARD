const art = {
  serang: ['세랑이', 'serang-run.webp', 'warm'],
  cheer: ['세랑이 환호', 'serang-cheer.webp', 'warm'],
  music: ['세랑이 음악', 'serang-music.webp', 'warm'],
  murang: ['무랑이', 'murang.webp', 'cool'],
  heart: ['무랑이 응원', 'murang-heart.webp', 'cool'],
  school: ['한국세무금융고등학교 로고', 'school-crest.webp', 'school'],
};

export const asset = (id) => `./assets/characters/${art[id][1]}`;
export const mascotName = (id) => art[id][0];

export function portrait(id, classes = '') {
  return `<span aria-hidden="true" class="portrait ${art[id][2]} ${classes}"><img src="${asset(id)}" alt="" draggable="false"></span>`;
}

export const patterns = ['cheer', 'murang', 'school', 'music', 'heart'];
