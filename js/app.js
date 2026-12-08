import { Session } from './core/session.js';
import { ArcadeAudio } from './core/audio.js';
import { difficulties, range } from './core/math.js';
import { getStorage, load, modeKey, record, resetRecords, save } from './core/storage.js';
import { games } from './games/index.js';
import { icon } from './ui/graphics.js';
import { duration, gallery, hero, navLinks, navigation, percent, points, records, settingControls } from './ui/lobby.js';
import { thumbnail } from './ui/thumbnails.js';

const main = document.querySelector('#main');
const header = document.querySelector('#header');
const footer = document.querySelector('#footer');
const mobile = document.querySelector('#mobile');
const storage = getStorage();
const state = load(storage);
const audio = new ArcadeAudio(state.settings);
const validRoutes = new Set(navigation.map(([route]) => route));
let route;
let filter = 'all';
let active;
let session;
let options = { difficulty: 'normal', visual: state.settings.visual };
let lastRun;
let high;
let pointer;
let saved = true;

const text = (selector, value) => {
  const node = main.querySelector(selector);
  if (node && node.textContent !== String(value)) node.textContent = value;
};

function updateAccessibility() {
  document.documentElement.classList.toggle('reduced', state.settings.reduced);
  document.documentElement.classList.toggle('no-shake', !state.settings.shake);
}

function persist() {
  saved = save(storage, state);
  text('#storage-status', saved ? '' : '브라우저 저장소를 사용할 수 없어 이번 접속 중에만 유지됩니다.');
}

function shell(selected) {
  document.body.classList.toggle('playing', route === 'play');
  header.innerHTML = `<div class="header-inner"><a class="brand" href="#home">
    <img src="./assets/characters/school.svg" alt="" width="41" height="41">
    <span><b>한세고 두뇌 게임!</b><small>HANSE MEMORY ARCADE</small></span></a>
    <nav class="desktop-nav" aria-label="주 메뉴">${navLinks(selected)}</nav>
    <button type="button" data-command="mute" class="icon-button sound-toggle" aria-pressed="${!state.settings.sound}" aria-label="${state.settings.sound ? '일반 사운드 끄기' : '일반 사운드 켜기'}">${icon(state.settings.sound ? 'volume' : 'mute', 19)}</button></div>`;
  mobile.innerHTML = navLinks(selected);
  footer.innerHTML = `<div class="footer-inner"><span>© 한국세무금융고등학교 · HANSE MEMORY ARCADE</span><span>v0.1</span></div>`;
}

function stopSession() {
  session?.dispose();
  session = undefined;
  pointer = undefined;
}

function resetScroll() {
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

function openRoute() {
  stopSession();
  const requested = location.hash.slice(1);
  route = validRoutes.has(requested) ? requested : 'home';
  shell(route);
  if (route === 'home' || route === 'games') {
    main.innerHTML = (route === 'home' ? hero() : '') + gallery(games, state, filter);
  } else if (route === 'records' || route === 'stats') {
    main.innerHTML = records(games, state, route === 'stats');
  } else {
    main.innerHTML = settingControls(state.settings);
    if (!saved) text('#storage-status', '브라우저 저장소를 사용할 수 없어 이번 접속 중에만 유지됩니다.');
  }
  resetScroll();
}

function navigate(page) {
  if (location.hash === `#${page}`) openRoute();
  else location.hash = page;
}

function setup(game) {
  stopSession();
  active = game;
  route = 'setup';
  shell('games');
  const silent = game.id === 'sound';
  const first = state.tutorials[game.id] !== true;
  const modes = Object.entries(difficulties).map(([key, info]) =>
    `<button class="secondary difficulty" type="button" data-difficulty="${key}" aria-pressed="${options.difficulty === key}">${info.name}</button>`).join('');
  main.innerHTML = `<section class="inner-page setup" style="--accent:${game.color}">
    <a href="#games" class="back-link">${icon('back', 17)} 게임 선택</a>
    <div class="panel setup-panel">
      <div class="setup-art card-art">${thumbnail(game)}</div>
      <div class="setup-content"><div class="section-kicker">${game.en}</div><h1>${game.name}</h1><p>${game.description}</p>
        <div class="tutorial-note"><img src="./assets/characters/${silent ? 'fox' : 'serang'}.svg" alt=""><div><strong>세랑이의 플레이 가이드</strong><p>${game.guide}</p></div></div>
        <h2>난이도</h2><div class="difficulty-list" aria-label="난이도">${modes}</div>
        ${silent ? `<div class="sound-options">
          <label><input type="checkbox" data-setting="notes" ${state.settings.notes ? 'checked' : ''}> 게임 음을 별도로 재생</label>
          <label><input type="checkbox" data-setting="visual" ${options.visual ? 'checked' : ''}> 시각 보조 모드</label>
          <p id="audio-status" role="status">일반 사운드를 꺼도 게임 음은 별도로 재생할 수 있어요. 모드별 최고 기록은 따로 저장돼요.</p></div>` : ''}
        <div class="actions"><button class="primary" type="button" data-command="start">${icon('play', 18)} ${first ? '연습 건너뛰고 시작' : '게임 시작'}</button>
          <button class="secondary" type="button" data-command="practice">${first ? '연습 문제' : '튜토리얼 다시 보기'}</button></div>
      </div>
    </div></section>`;
  resetScroll();
}

const phaseLabels = {
  ready: '준비하세요!', memory: '기억하세요!', cover: '잠시 기다려 주세요!', input: '정답을 입력하세요!',
  success: '정답!', fail: '아쉬워요!',
};

function mascotMessage(run) {
  if (run.paused) return '쉬었다가 계속해도 괜찮아요.';
  if (run.phase === 'fail') return '정답을 확인하고 새로운 문제에 도전해요.';
  if (run.phase === 'success') {
    if ([5, 10, 20].includes(run.combo)) return `${run.combo}콤보 달성! 정말 멋져요!`;
    return run.options.practice ? '잘했어요! 연습을 마쳤어요.' : `+${points(run.gain)}점 · 다음 레벨로 가요!`;
  }
  if (run.phase === 'memory') return run.game.id === 'sound' ? '음의 순서에 집중해요.' : '지금 보이는 것을 자세히 기억해요.';
  if (run.phase === 'input') return run.game.id === 'objects' ? '달라진 칸을 모두 고른 뒤 제출하세요.' : '방금 기억한 답을 입력해요.';
  return run.options.practice ? '연습 기록은 점수에 포함되지 않아요.' : '시작할 준비가 되었나요?';
}

function gameShell() {
  main.innerHTML = `<section class="play-page" style="--accent:${active.color}">
    <div class="play-heading">
      <div><a class="back-link" href="#home">${icon('back', 16)} 홈</a><h1>${active.name}</h1></div>
      <button type="button" class="secondary pause-button" data-command="pause">${icon('pause', 17)} <span>일시정지</span></button>
    </div>
    <div class="hud">
      <div><span>레벨</span><b id="level"></b></div><div><span>현재 점수</span><b id="score"></b></div>
      <div><span>최고 점수</span><b id="best"></b></div><div><span>체력</span><b id="hearts"></b></div><div><span>콤보</span><b id="combo"></b></div>
    </div>
    <div class="panel play-panel">
      <div class="phase-line"><h2 id="phase-label" aria-live="polite"></h2><span class="timer">${icon('clock', 16)} <span id="time-left"></span></span></div>
      <div class="time-track"><i id="time-bar"></i></div>
      <div class="arena"><div id="board" class="board"></div><div id="overlay"></div></div>
    </div>
    <div id="mascot" class="mascot-tip"><img src="./assets/characters/${active.id === 'sound' ? 'fox' : 'serang'}.svg" alt=""><p id="game-tip"></p></div>
  </section>`;
}

// Preserve focused controls and CSS transitions when only a tile's state changes.
function patch(parent, template) {
  const source = [...template.childNodes];
  source.forEach((updated, index) => {
    const current = parent.childNodes[index];
    if (!current) {
      parent.append(updated.cloneNode(true));
    } else if (current.nodeType !== updated.nodeType || current.nodeName !== updated.nodeName) {
      current.replaceWith(updated.cloneNode(true));
    } else if (current.nodeType === Node.TEXT_NODE) {
      if (current.data !== updated.data) current.data = updated.data;
    } else {
      for (const attribute of [...current.attributes]) {
        if (!updated.hasAttribute(attribute.name)) current.removeAttribute(attribute.name);
      }
      for (const attribute of updated.attributes) {
        if (current.getAttribute(attribute.name) !== attribute.value) current.setAttribute(attribute.name, attribute.value);
      }
      patch(current, updated);
    }
  });
  while (parent.childNodes.length > source.length) parent.lastChild.remove();
}

let previousOverlay = '';
const boardTemplate = document.createElement('template');

function updateGame(repaint) {
  if (!session || route !== 'play') return;
  const run = session;
  const remaining = Math.max(0, run.limit - run.elapsed);
  text('#time-left', `${Math.ceil(remaining / 1000)}초`);
  main.querySelector('#time-bar').style.width = `${100 * remaining / run.limit}%`;
  if (!repaint) return;

  text('#level', `Lv.${run.level}`);
  text('#score', points(run.score));
  text('#best', points(state.games[active.id]?.modes[run.options.mode]?.best));
  text('#combo', `${run.combo}×`);
  const hearts = main.querySelector('#hearts');
  if (hearts.dataset.count !== String(run.hearts)) {
    hearts.dataset.count = run.hearts;
    hearts.setAttribute('aria-label', `체력 ${run.hearts} / 3`);
    hearts.innerHTML = range(3).map((index) => `<span class="${index < run.hearts ? 'heart-full' : 'heart-empty'}">${icon('heart', 15)}</span>`).join('');
  }
  const tip = main.querySelector('#mascot');
  tip.dataset.phase = run.paused ? 'paused' : run.phase;
  const mascot = tip.querySelector('img');
  const portrait = active.id === 'sound' ? 'fox' : !run.paused && ['memory', 'input'].includes(run.phase) ? 'serang-focus' : 'serang';
  const src = `./assets/characters/${portrait}.svg`;
  if (mascot.getAttribute('src') !== src) mascot.setAttribute('src', src);
  const status = run.paused ? '일시정지' : phaseLabels[run.phase];
  text('#phase-label', status);
  main.querySelector('.play-panel').dataset.phase = run.paused ? 'paused' : run.phase;
  text('#game-tip', mascotMessage(run));

  const overlay = main.querySelector('#overlay');
  const board = main.querySelector('#board');
  const canPlay = !run.paused && run.phase === 'input';
  let content = '';
  if (run.paused) {
    content = `<div class="round-overlay pause-overlay" role="group" aria-label="일시정지 메뉴">
      <strong>잠깐 쉬어가기</strong><button type="button" class="primary" data-command="resume">${icon('play', 17)} 이어서 플레이</button>
      <button type="button" class="secondary" data-command="end">게임 종료</button></div>`;
  } else if (run.phase === 'ready') {
    content = `<div class="round-overlay countdown" aria-hidden="true"><strong>${Math.ceil(remaining / 1000)}</strong></div>`;
  }
  if (content !== previousOverlay) {
    overlay.innerHTML = content;
    previousOverlay = content;
    if (run.paused) overlay.querySelector('button').focus();
  }
  board.dataset.phase = run.phase;
  board.classList.toggle('blocked', !canPlay);
  board.inert = run.paused || run.phase === 'ready';
  boardTemplate.innerHTML = active.view(run.round, run.phase, {
    cue: run.cue, pressed: run.pressed, visual: run.options.visual, symbols: state.settings.symbols,
  });
  boardTemplate.content.querySelectorAll('button').forEach((button) => { button.tabIndex = canPlay ? 0 : -1; });
  patch(board, boardTemplate.content);
  if (run.phase === 'memory' && board.dataset.entered !== 'memory' && active.id === 'grid') audio.effect('tile');
  board.dataset.entered = run.phase;
}

let launch = 0;
async function start(practice) {
  if (active.id === 'sound' && !state.settings.notes && !options.visual) {
    text('#audio-status', '게임 음 또는 시각 보조를 켠 뒤 시작해 주세요.');
    return;
  }
  const attempt = ++launch;
  const game = active;
  const issue = route;
  const ready = await audio.unlock();
  if (attempt !== launch || active !== game || route !== issue) return;
  if (game.id === 'sound' && !ready && !options.visual) {
    if (route !== 'setup') setup(game);
    text('#audio-status', '이 브라우저에서 오디오를 시작할 수 없습니다. 시각 보조를 켜 주세요.');
    return;
  }
  stopSession();
  state.tutorials[game.id] = true;
  persist();
  route = 'play';
  shell('games');
  gameShell();
  previousOverlay = '';
  const mode = modeKey(options.difficulty, game.id, options.visual);
  session = new Session(game, { ...options, mode, practice }, audio, updateGame, (run) => {
    session = undefined;
    high = !practice && record(state, run);
    lastRun = run;
    if (!practice) persist();
    audio.effect(high ? 'high' : 'end');
    showResults(practice);
  });
  audio.music(game.id !== 'sound');
  updateGame(true);
  resetScroll();
}

function showResults(practice) {
  route = 'result';
  shell('games');
  const run = lastRun;
  const measures = [
    ['최고 도달 레벨', `Lv.${run.level}`], ['정답률', percent(run.accuracy)], ['성공 라운드', run.successes],
    ['실패 라운드', run.failures], ['최대 콤보', run.combo], ['평균 입력 시간', `${(run.input / 1000).toFixed(1)}초`],
    ['총 플레이 시간', duration(run.time)],
  ];
  main.innerHTML = `<section class="inner-page result" style="--accent:${active.color}"><div class="panel result-panel ${high ? 'high-score' : ''}">
    <div class="result-stage">
      ${high ? `<div class="confetti" aria-hidden="true">${range(12).map((index) => `<i style="--i:${index}"></i>`).join('')}</div>` : ''}
      <img src="./assets/characters/serang.svg" alt="">
      <div><div class="section-kicker">${active.name}</div><h1>${practice ? '연습 완료' : high ? '새로운 최고 기록!' : '게임 결과'}</h1>
      <div class="result-score">${points(run.score)} <small>점</small></div><p>${practice ? '연습 결과는 개인 기록에 포함되지 않아요.' : high ? '세랑이와 함께 기록을 축하해요!' : '플레이를 마쳤어요. 한 번 더 도전해 볼까요?'}</p></div>
    </div>
    <div class="result-metrics">${measures.map(([label, value]) => `<div><span>${label}</span><b>${value}</b></div>`).join('')}</div>
    <div class="actions"><button class="primary" type="button" data-command="start">${icon('play', 18)} ${practice ? '정식 게임 시작' : '다시 도전'}</button>
      <a class="secondary" href="#games">다른 게임</a><a class="secondary" href="#home">홈</a><a class="secondary" href="#records">나의 기록</a></div>
    ${saved ? '' : '<p class="board-note">브라우저 저장소를 사용할 수 없어 기록이 이번 접속 중에만 유지됩니다.</p>'}
  </div></section>`;
  resetScroll();
}

function command(name) {
  if (name === 'mute') {
    state.settings.sound = !state.settings.sound;
    if (!state.settings.sound) audio.stop(false);
    else audio.unlock().then(() => { if (session && !session.paused) audio.music(active.id !== 'sound'); });
    const toggle = header.querySelector('.sound-toggle');
    toggle.setAttribute('aria-pressed', String(!state.settings.sound));
    toggle.setAttribute('aria-label', state.settings.sound ? '일반 사운드 끄기' : '일반 사운드 켜기');
    toggle.innerHTML = icon(state.settings.sound ? 'volume' : 'mute', 19);
    persist();
  } else if (name === 'start' || name === 'practice') {
    void start(name === 'practice');
  } else if (name === 'pause' || name === 'resume') {
    session?.togglePause();
    if (name === 'resume') main.querySelector('.pause-button')?.focus();
  } else if (name === 'end') {
    session?.end();
  } else if (name === 'reset' && window.confirm('현재 브라우저에 저장된 모든 게임 기록과 통계를 삭제할까요?')) {
    resetRecords(state);
    persist();
    if (saved) text('#storage-status', '기록을 초기화했습니다.');
  }
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('button, a');
  if (!trigger) return;
  if (trigger.classList.contains('skip')) {
    event.preventDefault();
    main.focus();
    return;
  }
  const { game, command: action, filter: nextFilter, difficulty, act } = trigger.dataset;
  if (act !== undefined) {
    session?.act(act);
    return;
  }
  if (game || action || nextFilter || difficulty || trigger.getAttribute('href')?.startsWith('#')) {
    audio.effect('tap');
  }
  if (game) {
    void audio.unlock().then(() => audio.effect('tap'));
    setup(games.find((entry) => entry.id === game));
  } else if (action) command(action);
  else if (difficulty) {
    options.difficulty = difficulty;
    main.querySelectorAll('[data-difficulty]').forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.difficulty === difficulty)));
  } else if (nextFilter) {
    filter = nextFilter;
    main.querySelector('.gallery').outerHTML = gallery(games, state, filter);
    main.querySelector(`[data-filter="${filter}"]`).focus({ preventScroll: true });
  } else {
    const hash = trigger.getAttribute('href')?.slice(1);
    if (validRoutes.has(hash)) {
      event.preventDefault();
      navigate(hash);
    }
  }
});

document.addEventListener('input', (event) => {
  const input = event.target;
  const key = input.dataset.setting;
  if (!key) return;
  state.settings[key] = input.type === 'range' ? Number(input.value) / 100 : input.checked;
  if (input.type === 'range') input.nextElementSibling.textContent = `${input.value}%`;
  if (key === 'visual') options.visual = input.checked;
  if (key === 'sound') shell(route);
  updateAccessibility();
  persist();
});

document.addEventListener('keydown', (event) => {
  if (!session || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    session.togglePause();
    return;
  }
  if (event.key === 'Enter' && event.target.closest('button, a')) return;
  const action = active.key?.(event.key, session.round);
  if (action !== undefined && action !== false) {
    event.preventDefault();
    session.act(action);
  }
});

main.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0 || !event.target.closest('.maze-board') || session?.phase !== 'input' || session.paused) return;
  const map = event.target.closest('.maze-board');
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  map.setPointerCapture(event.pointerId);
});
main.addEventListener('pointerup', (event) => {
  if (pointer?.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  pointer = undefined;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 15) return;
  const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  session?.act(direction);
});
main.addEventListener('pointercancel', () => { pointer = undefined; });
document.addEventListener('visibilitychange', () => { if (document.hidden) session?.togglePause(true); });
window.addEventListener('hashchange', openRoute);
updateAccessibility();
openRoute();
