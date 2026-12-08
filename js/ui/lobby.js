import { difficulties } from '../core/math.js';
import { icon } from './graphics.js';
import { thumbnail } from './thumbnails.js';

export const navigation = [
  ['home', '홈', 'home'], ['games', '게임 선택', 'games'], ['records', '나의 기록', 'trophy'],
  ['stats', '플레이 통계', 'chart'], ['settings', '설정', 'settings'],
];

const scoreFormat = new Intl.NumberFormat('ko-KR');
export const points = (score = 0) => scoreFormat.format(score);
export const percent = (value) => `${Math.round(value * 100)}%`;
export const duration = (milliseconds) => {
  const seconds = Math.floor(milliseconds / 1000);
  return seconds < 60 ? `${seconds}초` : `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
};

export function navLinks(current) {
  return navigation.map(([page, label, glyph]) =>
    `<a href="#${page}" class="${page === current ? 'current' : ''}" ${page === current ? 'aria-current="page"' : ''}>${icon(glyph, 17)}<span>${label}</span></a>`).join('');
}

export function hero() {
  return `<section class="hero" aria-labelledby="hero-title">
    <div class="hero-text">
      <div class="lab-label"><i></i> HANSE MEMORY ARCADE</div>
      <h1 id="hero-title">한세고 <span>두뇌 게임!</span></h1>
      <p>세랑이와 함께 당신의 기억력에 도전하세요!<br>오늘의 최고 기록을 만들어 볼까요?</p>
      <a class="primary hero-button" href="#games">${icon('play', 19)} 게임 시작하기 ${icon('arrow', 18)}</a>
    </div>
    <div class="hero-art" aria-hidden="true">
      <div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="orbit orbit-three"></div>
      <div class="art-spark spark-one">✧</div><div class="art-spark spark-two">✦</div><div class="art-spark spark-three">✧</div>
      <div class="float-tile float-grid">${icon('games', 29)}</div>
      <div class="float-tile float-spark">${icon('spark', 27)}</div>
      <div class="float-tile float-chip">07</div>
      <div class="mascot-shadow"></div>
      <img class="hero-mascot" src="./assets/characters/serang.svg" alt="">
    </div>
    <div class="hero-version">VERSION 0.1</div>
  </section>`;
}

const filters = [['all', '전체'], ['memory', '기억력'], ['focus', '관찰 · 집중']];

export function gallery(games, state, active = 'all') {
  const cards = games.filter((game) => active === 'all' || game.group === active).map((game) => {
    const record = state.games[game.id];
    return `<article class="game-card" style="--accent:${game.color}">
      <div class="card-art">${thumbnail(game)}<span class="card-type">${game.type}</span></div>
      <div class="card-body"><h3>${game.name}</h3><p>${game.description}</p>
        <div class="card-bottom"><div class="mini-record">${icon('trophy', 14)} <span>${record ? `${points(record.best)}점 · Lv.${record.level}` : '기록 없음'}</span></div>
        <button type="button" class="card-play" data-game="${game.id}" aria-label="${game.name} 시작">${icon('play', 16)}</button></div>
      </div></article>`;
  });
  return `<section class="gallery" aria-labelledby="gallery-title"><div class="section-heading">
    <div><div class="section-kicker">THE ARCADE</div><h2 id="gallery-title">미니게임</h2></div>
    <div class="filters" aria-label="게임 필터">${filters.map(([key, label]) => `<button type="button" data-filter="${key}" aria-pressed="${active === key}">${label}</button>`).join('')}</div>
    </div><div class="game-cards">${cards.join('')}</div></section>`;
}

function trend(history = []) {
  if (history.length < 2) return '<span class="muted">기록 2회부터 표시</span>';
  const max = Math.max(1, ...history);
  const coords = history.map((score, index) => `${5 + index * 130 / (history.length - 1)},${35 - 30 * score / max}`);
  return `<svg viewBox="0 0 140 40" class="trend" role="img" aria-label="최근 점수 변화"><path d="M5 35h130" stroke="currentColor" opacity=".3"/><polyline points="${coords.join(' ')}" stroke="currentColor" stroke-width="2" fill="none"/></svg>`;
}

export function records(games, state, showStats) {
  const ordered = [...games].sort((a, b) => (state.games[b.id]?.plays ?? 0) - (state.games[a.id]?.plays ?? 0));
  const total = Object.values(state.games).reduce((acc, game) => ({ plays: acc.plays + game.plays, time: acc.time + game.time }), { plays: 0, time: 0 });
  const cards = games.map((game) => {
    const record = state.games[game.id];
    const rate = record?.plays ? record.accuracy / record.plays : 0;
    const modes = Object.entries(difficulties).flatMap(([key, difficulty]) => {
      const variants = game.id === 'sound' ? [[':audio', ' · 청각'], [':visual', ' · 시각 보조']] : [['', '']];
      return variants.map(([suffix, label]) => {
        const mode = record?.modes[key + suffix];
        return `<li><span>${difficulty.name}${label}</span><strong>${mode ? `${points(mode.best)}점 · Lv.${mode.level}` : '—'}</strong></li>`;
      });
    }).join('');
    return `<article class="panel record-card" style="--accent:${game.color}"><h3>${game.name}</h3><p>${game.type}</p>
      <div class="record-primary"><strong>${points(record?.best)}점</strong><span>최고 Lv.${record?.level ?? '—'}</span></div>
      ${showStats ? `<div class="stat-label"><span>평균 정답률</span><b>${record?.plays ? percent(rate) : '—'}</b></div>
        <div class="accuracy-meter"><i style="width:${Math.min(100, Math.max(0, rate * 100))}%"></i></div>
        <p>${record?.plays ?? 0}회 · ${duration(record?.time ?? 0)} · 최대 ${record?.combo ?? 0}콤보</p>${trend(record?.history)}`
        : `<ul class="mode-list">${modes}</ul>`}</article>`;
  });
  const rows = state.recent.map((run) => {
    const game = games.find((item) => item.id === run.id);
    return `<li><span><strong>${game.name}</strong> <small>${new Date(run.date).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}</small></span><span>Lv.${Number(run.level) || 0} · ${points(run.score)}점</span></li>`;
  });
  return `<section class="inner-page"><h1>${showStats ? '플레이 통계' : '나의 기록'}</h1>
    <p class="page-intro">${showStats ? '게임 내 정답률로 기억 유형별 성과를 확인하세요. 실제 IQ, 지능, 의학적 인지 능력을 측정하지 않습니다.' : '기록은 현재 기기와 브라우저에 저장됩니다.'}</p>
    ${showStats ? `<div class="summary-strip"><div><span>전체 플레이</span><b>${total.plays}회</b></div><div><span>전체 플레이 시간</span><b>${duration(total.time)}</b></div><div><span>가장 많이 플레이</span><b>${total.plays ? ordered[0].name : '—'}</b></div></div>` : ''}
    <div class="record-grid">${cards.join('')}</div>
    <section class="panel recent"><h2>최근 플레이</h2>${rows.length ? `<ul>${rows.join('')}</ul>` : '<p>미니게임을 플레이하면 최근 기록이 표시됩니다.</p>'}</section>
  </section>`;
}

export function settingControls(settings) {
  const toggle = (key, title, desc) => `<label class="setting-row"><span><b>${title}</b><small>${desc}</small></span><input type="checkbox" data-setting="${key}" ${settings[key] ? 'checked' : ''}><i aria-hidden="true"></i></label>`;
  const slider = (key, title) => `<label class="setting-row range-row"><span><b>${title}</b></span><input type="range" data-setting="${key}" min="0" max="100" value="${Math.round(settings[key] * 100)}"><output>${Math.round(settings[key] * 100)}%</output></label>`;
  return `<section class="inner-page"><h1>설정</h1><div class="settings-grid">
    <section class="panel setting-panel"><h2>${icon('volume')} 사운드</h2>
      ${toggle('sound', '일반 사운드', '배경 음악과 게임 효과음')}${slider('music', '배경 음악 음량')}${slider('effects', '효과음 음량')}
      ${toggle('notes', '사운드 메모리 게임 음', '일반 사운드 설정과 별도로 적용됩니다.')}</section>
    <section class="panel setting-panel"><h2>${icon('settings')} 접근성</h2>
      ${toggle('symbols', '색상 기호 표시', '컬러 코드의 색마다 다른 모양을 표시합니다.')}
      ${toggle('visual', '사운드 메모리 시각 보조', '음이 재생될 때 대응하는 건반을 표시합니다.')}
      ${toggle('reduced', '애니메이션 줄이기', '캐릭터와 화면 전환 효과를 줄입니다.')}
      ${toggle('shake', '화면 흔들림', '실패했을 때 게임판을 짧게 흔듭니다.')}</section>
    <section class="panel setting-panel"><h2>${icon('trophy')} 저장 데이터</h2><p>게임 기록과 통계를 초기화할 수 있습니다.</p>
      <button type="button" class="secondary danger" data-command="reset">기록 초기화</button><p id="storage-status" role="status"></p></section>
    </div></section>`;
}
