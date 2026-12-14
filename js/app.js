import { Session } from './core/session.js?v=0.3';
import { ArcadeAudio } from './core/audio.js?v=0.3';
import { instruments, pitchCodes, pitches, soundProfile } from './core/audio-profile.js?v=0.3';
import { keybed, keyLabel } from './games/sound.js?v=0.3';
import { difficulties, range } from './core/math.js?v=0.3';
import { getStorage, load, modeKey, record, resetRecords, save, selections } from './core/storage.js?v=0.3';
import { games } from './games/index.js?v=0.3';
import { icon } from './ui/graphics.js?v=0.3';
import { duration, gallery, hero, navLinks, navigation, percent, points, records, settingControls } from './ui/lobby.js?v=0.3';
import { asset, portrait } from './ui/mascots.js?v=0.3';
import { reaction } from './ui/reactions.js?v=0.3';
import { thumbnail } from './ui/thumbnails.js?v=0.3';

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
let helpOpen = false;
let priorBest;
let lastRun;
let high;
let pointer;
let saved = true;
let previewRequest = 0;
let auditioning = false;
let launch = 0;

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
    <img src="${asset('school')}" alt="한국세무금융고등학교 로고" width="43" height="43">
    <span><b>한세고 두뇌 게임!</b><small>HANSE MEMORY ARCADE</small></span></a>
    <nav class="desktop-nav" aria-label="주 메뉴">${navLinks(selected)}</nav>
    <button type="button" data-command="mute" class="icon-button sound-toggle" aria-pressed="${!state.settings.sound}" aria-label="${state.settings.sound ? '일반 사운드 끄기' : '일반 사운드 켜기'}">${icon(state.settings.sound ? 'volume' : 'mute', 19)}</button></div>`;
  mobile.innerHTML = navLinks(selected);
  footer.innerHTML = `<div class="footer-inner"><span>© 한국세무금융고등학교 · HANSE MEMORY ARCADE</span><span>v0.3</span></div>`;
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

function syncMusic() {
  const menuTrack = route === 'home' ? 'home' : route === 'result' ? (high ? 'record' : 'result') : 'games';
  const track = route === 'play' ? (!session?.paused && active.id !== 'sound' ? active.id : undefined)
    : route === 'setup' && active?.id === 'sound' ? (auditioning ? undefined : 'sound') : menuTrack;
  audio.music(document.hidden ? undefined : track);
}

function awaken() {
  if (audio.context?.state === 'running') return;
  void audio.unlock().then((ready) => { if (ready) syncMusic(); });
}

function leavePreview() {
  previewRequest++;
  auditioning = false;
  if (route === 'setup' && active?.id === 'sound') {
    for (const voice of audio.voices) if (voice.bus === 'notes') audio.cut(voice);
  }
}

function openRoute() {
  launch++;
  leavePreview();
  stopSession();
  audio.focus(false, false);
  const requested = location.hash.slice(1);
  route = validRoutes.has(requested) ? requested : 'home';
  shell(route);
  if (route === 'home' || route === 'games') {
    main.innerHTML = (route === 'home' ? hero(games, state) : '') + gallery(games, state, filter);
  } else if (route === 'records' || route === 'stats') {
    main.innerHTML = records(games, state, route === 'stats');
  } else {
    main.innerHTML = settingControls(state.settings);
    if (!saved) text('#storage-status', '브라우저 저장소를 사용할 수 없어 이번 접속 중에만 유지됩니다.');
  }
  syncMusic();
  resetScroll();
}

function navigate(page) {
  if (location.hash === `#${page}`) openRoute();
  else location.hash = page;
}

const gameOptions = {
  grid: ['gridMode', '기억 방식'],
  maze: ['mazeActor', '플레이 캐릭터'],
  color: ['colorMode', '기억 방식'],
};

function setupChoice(game) {
  if (!gameOptions[game.id]) return '';
  const [key, title] = gameOptions[game.id];
  return `<fieldset class="game-options"><legend>${title}</legend>
    ${Object.entries(selections[key]).map(([value, label]) =>
      `<label><input type="radio" name="${key}" data-setting="${key}" value="${value}" ${state.settings[key] === value ? 'checked' : ''}>
        <span>${key === 'mazeActor' ? portrait(value) : ''}${label}</span></label>`).join('')}
  </fieldset>`;
}

function previewKeys() {
  const level = difficulties[options.difficulty].start;
  const keys = soundProfile(options.difficulty, level).keys;
  return keybed(keys, (pitch) => `<button type="button" class="piano-key" data-preview="${pitch}" aria-label="${keyLabel(pitch)} 미리 듣기"><span>${pitches[pitch]}</span><small>${pitchCodes[pitch]}</small></button>`);
}

function soundSetup() {
  return `<div class="sound-options audition">
    <div class="audition-heading"><h2>악기 연습실</h2><label>악기 <select data-setting="instrument">${Object.entries(instruments).map(([id, item]) =>
      `<option value="${id}" ${state.settings.instrument === id ? 'selected' : ''}>${item.label}</option>`).join('')}</select></label></div>
    <div class="audition-keys" style="--instrument:${instruments[state.settings.instrument].color}">${previewKeys()}</div>
    <label class="instrument-volume">건반 음량 <input type="range" data-setting="instrumentVolume" min="0" max="100" value="${Math.round(state.settings.instrumentVolume * 100)}"><output>${Math.round(state.settings.instrumentVolume * 100)}%</output></label>
    <label><input type="checkbox" data-setting="notes" ${state.settings.notes ? 'checked' : ''}> 게임 악기 음</label>
    <label><input type="checkbox" data-setting="visual" ${options.visual ? 'checked' : ''}> 시각 보조 모드</label>
    <p id="audio-status" role="status">건반을 자유롭게 눌러 보세요. 정식 게임의 기억·입력 단계에는 악기 음만 재생됩니다.</p>
  </div>`;
}

async function preview(pitch) {
  if (!state.settings.notes) {
    text('#audio-status', '게임 악기 음을 켜면 미리 들을 수 있어요.');
    return;
  }
  const id = ++previewRequest;
  const instrument = state.settings.instrument;
  if (!await audio.unlock() || route !== 'setup' || id !== previewRequest) return;
  auditioning = true;
  audio.music(undefined, { immediate: true });
  try {
    const bank = await audio.bank(instrument);
    if (id !== previewRequest || route !== 'setup') return;
    audio.sample(bank, Number(pitch), audio.context.currentTime, 650, true);
    text('#audio-status', `${instruments[instrument].label} · ${keyLabel(pitch)}`);
  } catch {
    if (id === previewRequest) text('#audio-status', '음원을 불러오지 못했어요. 다시 눌러 주세요.');
  }
}

function setup(game) {
  launch++;
  leavePreview();
  stopSession();
  audio.focus(false, false);
  active = game;
  route = 'setup';
  shell('games');
  const silent = game.id === 'sound';
  if (silent && audio.context && state.settings.notes) void audio.prepareInstrument(state.settings.instrument);
  const first = state.tutorials[game.id] !== true;
  const modes = Object.entries(difficulties).map(([key, info]) =>
    `<button class="secondary difficulty" type="button" data-difficulty="${key}" aria-pressed="${options.difficulty === key}">${info.name}</button>`).join('');
  main.innerHTML = `<section class="inner-page setup" style="--accent:${game.color}">
    <a href="#games" class="back-link">${icon('back', 17)} 게임 선택</a>
    <div class="panel setup-panel">
      <div class="setup-art card-art">${thumbnail(game)}${portrait(game.id === 'sound' ? 'music' : 'murang', 'gallery-actor')}</div>
      <div class="setup-content"><div class="section-kicker">${game.en}</div><h1>${game.name}</h1><p>${game.description}</p>
        <div class="tutorial-note">${portrait('murang')}<div><strong>무랑이의 플레이 가이드</strong><p>${game.guide}</p></div></div>
        <h2>난이도</h2><div class="difficulty-list" aria-label="난이도">${modes}</div>
        ${setupChoice(game)}
        ${silent ? soundSetup() : ''}
        <div class="actions"><button class="primary" type="button" data-command="start">${icon('play', 18)} ${first ? '연습 건너뛰고 시작' : '게임 시작'}</button>
          <button class="secondary" type="button" data-command="practice">${first ? '연습 문제' : '튜토리얼 다시 보기'}</button></div>
      </div>
    </div></section>`;
  syncMusic();
  resetScroll();
}

const phaseLabels = {
  ready: '준비하세요!', start: '시작!', memory: '기억하세요!', cover: '잠시 기다려 주세요!', input: '정답을 입력하세요!',
  success: '정답!', fail: '아쉬워요!',
};

function animatedValue(selector, value) {
  const node = main.querySelector(selector);
  if (node.textContent === value) return;
  const child = document.createElement('span');
  if (node.textContent) child.className = 'stat-pop';
  child.textContent = value;
  node.replaceChildren(child);
}

function gameShell() {
  main.innerHTML = `<section class="play-page" data-theme="${active.id}" style="--accent:${active.color}">
    <div class="play-heading">
      <div><a class="back-link" href="#home">${icon('back', 16)} 홈</a><h1>${active.name}</h1></div>
      <div class="play-tools">
        <button type="button" class="icon-button" data-command="help" aria-label="게임 설명">${icon('help', 18)}</button>
        <button type="button" class="icon-button pause-button" data-command="pause" aria-label="일시정지">${icon('pause', 18)}</button>
      </div>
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
    <div id="mascot" class="mascot-tip"><div class="tip-portraits"></div><p id="game-tip"></p></div>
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
  const bar = main.querySelector('#time-bar');
  bar.style.width = `${100 * remaining / run.limit}%`;
  bar.parentElement.classList.toggle('urgent', run.phase === 'input' && remaining <= 3000);
  if (!repaint) return;
  syncMusic();

  animatedValue('#level', `Lv.${run.level}`);
  animatedValue('#score', points(run.score));
  text('#best', points(state.games[active.id]?.modes[run.options.mode]?.best));
  animatedValue('#combo', `${run.combo}×`);
  main.querySelector('#combo').classList.toggle('combo-hot', run.combo >= 5);
  const hearts = main.querySelector('#hearts');
  if (hearts.dataset.count !== String(run.hearts)) {
    const previous = Number(hearts.dataset.count ?? run.hearts);
    hearts.dataset.count = run.hearts;
    hearts.setAttribute('aria-label', `체력 ${run.hearts} / 3`);
    hearts.innerHTML = range(3).map((index) => `<span class="${index < run.hearts ? 'heart-full' : 'heart-empty'} ${index >= run.hearts && index < previous ? 'heart-lost' : ''}">${icon('heart', 15)}</span>`).join('');
  }
  const tip = main.querySelector('#mascot');
  tip.dataset.phase = run.paused ? 'paused' : run.phase;
  const { actor, duo, line } = reaction(run);
  const pose = `${actor}${duo ? '-duo' : ''}`;
  if (tip.dataset.pose !== pose) {
    tip.dataset.pose = pose;
    tip.querySelector('.tip-portraits').innerHTML = portrait(actor) + (duo ? portrait(actor === 'heart' ? 'cheer' : 'heart') : '');
  }
  const special = run.phase === 'success' && !run.paused;
  const status = run.paused ? '일시정지' : phaseLabels[run.phase];
  text('#phase-label', status);
  main.querySelector('.play-panel').dataset.phase = run.paused ? 'paused' : run.phase;
  text('#game-tip', line);

  const overlay = main.querySelector('#overlay');
  const board = main.querySelector('#board');
  const canPlay = !run.paused && run.phase === 'input';
  let content = '';
  if (run.paused) {
    content = `<div class="round-overlay pause-overlay" role="group" aria-label="일시정지 메뉴">
      <strong>${helpOpen ? '게임 설명' : '잠깐 쉬어가기'}</strong>
      ${helpOpen ? `<p>${active.guide}</p>` : ''}
      <button type="button" class="primary" data-command="resume">${icon('play', 17)} 이어서 플레이</button>
      <div class="pause-actions"><button type="button" class="secondary" data-command="restart">${icon('reset', 15)} 재시작</button>
      <button type="button" class="secondary" data-command="end">게임 종료</button></div></div>`;
  } else if (run.phase === 'ready' || run.phase === 'start') {
    const count = run.phase === 'start' ? 'START!' : Math.max(1, Math.ceil(remaining / 1000));
    const subtitle = run.combo ? `다음 레벨 · Lv.${run.level}` : `레벨 ${run.level}`;
    content = `<div class="round-overlay countdown ${run.phase === 'start' ? 'countdown-go' : ''}" aria-hidden="true">
      ${portrait('school')}<span class="countdown-level">${subtitle}</span><strong>${count}</strong>
      ${portrait('cheer', 'countdown-actor countdown-serang')}${portrait('heart', 'countdown-actor countdown-murang')}</div>`;
  } else if (special) {
    content = `<div class="round-award" aria-hidden="true"><i>✦</i><i>✦</i><i>✦</i><strong>${run.perfect ? 'PERFECT · ' : ''}+${points(run.gain)}</strong></div>`;
  }
  if (content !== previousOverlay) {
    overlay.innerHTML = content;
    previousOverlay = content;
    if (run.paused) overlay.querySelector('button').focus();
  }
  board.dataset.phase = run.phase;
  board.classList.toggle('blocked', !canPlay);
  board.inert = run.paused || run.phase === 'ready' || run.phase === 'start';
  boardTemplate.innerHTML = active.view(run.round, run.phase, {
    cue: run.cue, pressed: run.pressed, visual: run.options.visual, symbols: state.settings.symbols,
  });
  boardTemplate.content.querySelectorAll('button').forEach((button) => { button.tabIndex = canPlay ? 0 : -1; });
  patch(board, boardTemplate.content);
}

async function start(practice) {
  if (active.id === 'sound' && !state.settings.notes && !options.visual) {
    text('#audio-status', '게임 음 또는 시각 보조를 켠 뒤 시작해 주세요.');
    return;
  }
  const attempt = ++launch;
  const preferences = { ...state.settings, ...options };
  const game = active;
  const issue = route;
  const sameLaunch = () => attempt === launch && active === game && route === issue;
  const ready = await audio.unlock();
  if (!sameLaunch()) return;
  let bank;
  if (game.id === 'sound' && preferences.notes) {
    text('#audio-status', '악기 음원을 준비하고 있어요…');
    if (!ready || !await audio.prepareInstrument(preferences.instrument)) {
      if (!sameLaunch()) return;
      if (route !== 'setup') setup(game);
      text('#audio-status', '음원을 준비할 수 없어요. 다시 시도하거나 게임 악기 음을 끄고 시각 보조를 켜 주세요.');
      return;
    }
    bank = await audio.bank(preferences.instrument);
    if (!sameLaunch() || state.settings.instrument !== preferences.instrument ||
      state.settings.notes !== preferences.notes || options.visual !== preferences.visual ||
      options.difficulty !== preferences.difficulty) return;
  }
  leavePreview();
  stopSession();
  state.tutorials[game.id] = true;
  persist();
  route = 'play';
  shell('games');
  gameShell();
  previousOverlay = '';
  helpOpen = false;
  const mode = modeKey(options.difficulty, game.id, options.visual, preferences);
  priorBest = state.games[game.id]?.modes[mode]?.best;
  session = new Session(game, { ...preferences, bank, mode, practice }, audio, updateGame, (run) => {
    session = undefined;
    high = !practice && record(state, run);
    lastRun = run;
    if (!practice) persist();
    audio.focus(false, false);
    audio.effect(high ? 'high' : 'end');
    showResults(practice);
  });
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
      <div class="result-ring" aria-hidden="true"></div>
      ${portrait(high ? 'cheer' : 'serang', 'result-actor result-serang')}${portrait('heart', 'result-actor result-murang')}
      <div class="result-lead"><div class="section-kicker">${active.name}</div><h1>${practice ? '연습 완료' : high ? '새로운 최고 기록!' : '게임 결과'}</h1>
      <div class="result-score">${points(run.score)} <small>점</small></div>
      <p>${practice ? '연습 결과는 개인 기록에 포함되지 않아요.' : priorBest === undefined ? '첫 번째 플레이 기록' : `이전 최고 ${points(priorBest)}점${high ? ` · +${points(run.score - priorBest)}점 갱신` : ''}`}</p></div>
    </div>
    <div class="result-metrics">${measures.map(([label, value]) => `<div><span>${label}</span><b>${value}</b></div>`).join('')}</div>
    <div class="actions"><button class="primary" type="button" data-command="start">${icon('play', 18)} ${practice ? '정식 게임 시작' : '다시 도전'}</button>
      <a class="secondary" href="#games">다른 게임</a><a class="secondary" href="#home">홈</a><a class="secondary" href="#records">나의 기록</a></div>
    ${saved ? '' : '<p class="board-note">브라우저 저장소를 사용할 수 없어 기록이 이번 접속 중에만 유지됩니다.</p>'}
  </div></section>`;
  syncMusic();
  resetScroll();
}

function command(name, trigger) {
  if (name === 'mute') {
    state.settings.sound = !state.settings.sound;
    if (!state.settings.sound) audio.stop({ notes: false });
    else awaken();
    audio.levels();
    syncMusic();
    const toggle = header.querySelector('.sound-toggle');
    toggle.setAttribute('aria-pressed', String(!state.settings.sound));
    toggle.setAttribute('aria-label', state.settings.sound ? '일반 사운드 끄기' : '일반 사운드 켜기');
    toggle.innerHTML = icon(state.settings.sound ? 'volume' : 'mute', 19);
    persist();
  } else if (name === 'start' || name === 'practice') {
    void start(name === 'practice');
  } else if (name === 'greet') {
    trigger.animate?.(document.documentElement.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches
      ? [{ opacity: 0.7 }, { opacity: 1 }] : [{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }],
    { duration: 260, easing: 'ease-out' });
  } else if (name === 'restart') {
    if (session) void start(session.options.practice);
  } else if (name === 'help') {
    if (!session) return;
    helpOpen = true;
    if (session.paused) updateGame(true);
    else session.togglePause(true);
  } else if (name === 'pause' || name === 'resume') {
    helpOpen = false;
    if (session?.paused) {
      const paused = session;
      void audio.unlock().then(() => {
        if (session === paused && !document.hidden) paused.togglePause(false);
      });
    } else session?.togglePause(true);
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
  const { game, command: action, filter: nextFilter, difficulty, act, preview: pitch } = trigger.dataset;
  if (pitch !== undefined) {
    void preview(pitch);
    return;
  }
  if (act !== undefined) {
    session?.act(act);
    return;
  }
  if (game || action || nextFilter || difficulty || trigger.getAttribute('href')?.startsWith('#')) {
    audio.effect('tap');
  }
  if (game) {
    audio.effect('select', .06);
    setup(games.find((entry) => entry.id === game));
  } else if (action) command(action, trigger);
  else if (difficulty) {
    options.difficulty = difficulty;
    const keys = main.querySelector('.audition-keys');
    if (keys) keys.innerHTML = previewKeys();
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
  state.settings[key] = input.type === 'range' ? Number(input.value) / 100
    : input.type === 'radio' || input.tagName === 'SELECT' ? input.value : input.checked;
  if (input.type === 'range') input.nextElementSibling.textContent = `${input.value}%`;
  if (key === 'visual') options.visual = input.checked;
  if (key === 'sound') shell(route);
  if (key === 'instrument') {
    leavePreview();
    main.querySelector('.audition-keys').style.setProperty('--instrument', instruments[input.value].color);
    text('#audio-status', `${instruments[input.value].label}의 건반을 눌러 보세요.`);
    if (audio.context) void audio.prepareInstrument(input.value);
  }
  audio.levels();
  syncMusic();
  updateAccessibility();
  persist();
});

document.addEventListener('keydown', (event) => {
  if (!session || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    command(session.paused ? 'resume' : 'pause');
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
document.addEventListener('pointerdown', awaken, { passive: true });
document.addEventListener('click', awaken);
document.addEventListener('keydown', awaken);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    session?.togglePause(true);
    audio.stop();
  } else syncMusic();
});
window.addEventListener('hashchange', openRoute);
updateAccessibility();
openRoute();
