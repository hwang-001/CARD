import test from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../js/games/index.js';
import { adjacent, directions } from '../js/games/maze.js';
import { Session } from '../js/core/session.js';
import { KEY, load, modeKey, record, save } from '../js/core/storage.js';

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const get = (id) => games.find((game) => game.id === id);

test('every game creates valid, solvable rounds across seeded levels', () => {
  for (const game of games) {
    for (let seed = 1; seed <= 30; seed++) {
      for (let level = 1; level <= 35; level++) {
        const round = game.create(level, seeded(seed));
        assert.ok(round.memory >= 1150 && round.limit > 0, game.id);
        let result;
        const act = (value) => { result = game.act(round, String(value)); };
        switch (game.id) {
          case 'grid':
            assert.equal(new Set(round.target).size, round.target.length);
            assert.ok(round.target.every((index) => index >= 0 && index < round.size ** 2));
            round.target.forEach(act);
            break;
          case 'sequence':
          case 'sound':
            assert.ok(round.target.every((index) => index >= 0 && index < round.count));
            round.target.forEach(act);
            break;
          case 'cards': {
            const groups = new Map();
            round.deck.forEach((face, index) => groups.set(face, [...(groups.get(face) ?? []), index]));
            assert.ok([...groups.values()].every((indices) => indices.length === 2));
            [...groups.values()].flat().forEach(act);
            break;
          }
          case 'number':
            assert.match(round.target, /^\d{3,24}$/);
            [...round.target].forEach(act);
            act('submit');
            break;
          case 'maze':
            assert.equal(new Set(round.trail).size, round.trail.length);
            assert.ok(round.walls.every((wall) => !round.trail.includes(wall)));
            for (const cell of round.trail.slice(1)) {
              const direction = Object.keys(directions).find((key) => adjacent(round.position, key, round.size) === cell);
              assert.ok(direction, 'path must be orthogonally adjacent');
              act(direction);
            }
            break;
          case 'objects': {
            const differing = round.before.flatMap((item, index) =>
              JSON.stringify(item) === JSON.stringify(round.after[index]) ? [] : [index]);
            assert.deepEqual(round.target, differing);
            assert.ok(differing.length > 0);
            differing.forEach(act);
            act('submit');
            break;
          }
          case 'color':
            round.target.forEach((value, index) => {
              assert.ok(value < round.count);
              act(`paint-${value}`);
              act(`cell-${index}`);
            });
            act('submit');
            break;
        }
        assert.deepEqual(result.result, 'success', game.id);
      }
    }
  }
});

test('number memory preserves 24 digits including leading zero', () => {
  const game = get('number');
  const round = game.create(32, () => 0);
  assert.equal(round.target, '0'.repeat(24));
  for (const digit of round.target) game.act(round, digit);
  assert.equal(game.act(round, 'submit').result, 'success');
  game.act(round, 'delete');
  assert.equal(game.act(round, 'submit').result, 'fail');
});

test('clock excludes paused and memory time, and duplicate failure cannot cost two hearts', () => {
  const audio = { effect() {}, note() {}, music() {}, stop() {} };
  let time = 0;
  let result;
  const run = new Session(get('number'), { difficulty: 'hard', mode: 'hard' }, audio, () => {}, (value) => { result = value; }, () => time);
  const advance = (delta) => { time += Math.ceil(delta); run.tick(); };
  try {
    assert.equal(run.level, 4);
    run.act('submit');
    assert.equal(run.hearts, 3);
    advance(run.limit);
    assert.equal(run.phase, 'start');
    run.act('submit');
    assert.equal(run.hearts, 3);
    advance(run.limit);
    run.togglePause(true);
    advance(5000);
    assert.equal(run.phase, 'memory');
    assert.equal(run.elapsed, 0);
    run.togglePause(false);
    advance(run.limit);
    advance(100);
    [...run.round.target].forEach((digit) => run.act(digit));
    run.act('submit');
    assert.ok(run.score > 0);
    assert.equal(run.combo, 1);
    advance(run.limit);
    assert.equal(run.level, 5);
    advance(run.limit);
    advance(run.limit);
    advance(run.limit);
    run.act('submit');
    run.act('submit');
    assert.equal(run.hearts, 2);
    assert.equal(run.combo, 0);
    run.end();
    assert.equal(result.input, 50);
    assert.equal(result.successes, 1);
    assert.equal(result.failures, 1);
  } finally {
    run.dispose();
  }
});

test('versioned saves recover from corruption and sound leaderboards are independent', () => {
  const storage = new Map();
  const adapter = { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  storage.set(KEY, '{');
  const state = load(adapter);
  const base = { id: 'sound', level: 2, score: 155, time: 3500, accuracy: 1, combo: 1 };
  assert.equal(record(state, { ...base, mode: 'easy:audio' }), true);
  assert.equal(record(state, { ...base, mode: 'easy:visual', score: 125 }), true);
  assert.equal(save(adapter, state), true);
  assert.deepEqual(load(adapter).games.sound.modes, { 'easy:audio': { best: 155, level: 2 }, 'easy:visual': { best: 125, level: 2 } });
  assert.deepEqual(load(undefined).games, {});
  assert.equal(save(undefined, state), false);
});

test('mascot grid uses both characters and validates the chosen identity at higher levels', () => {
  const game = get('grid');
  assert.equal(game.create(7, seeded(123), { gridMode: 'classic' }).casts, null);
  const round = game.create(7, seeded(123), { gridMode: 'mix' });
  assert.equal(round.identity, true);
  assert.deepEqual(new Set(Object.values(round.casts)), new Set(['cheer', 'murang']));
  assert.doesNotMatch(game.view(round, 'input'), /class="tile[^"]*"[^>]*><span aria-hidden="true" class="portrait/);
  game.act(round, 'actor-cheer');
  assert.equal(game.act(round, String(round.target[1])).result, 'fail');
  const solved = game.create(7, seeded(123), { gridMode: 'mix' });
  for (const index of solved.target) {
    game.act(solved, `actor-${solved.casts[index]}`);
    const next = game.act(solved, String(index));
    assert.equal(next.result, solved.chosen.length === solved.target.length ? 'success' : undefined);
  }
});

test('new modes preserve v0.1 scores, settings, and storage format after reload', () => {
  const legacy = { version: 1, settings: { sound: false, effects: 0.35 }, tutorials: { color: true },
    games: { color: { best: 980, level: 9, plays: 4, modes: { normal: { best: 980, level: 9 } }, history: [250, 980] } },
    recent: [{ id: 'color', mode: 'normal', score: 980, date: 1 }] };
  let content = JSON.stringify(legacy);
  const storage = { getItem: () => content, setItem: (_, value) => { content = value; } };
  const state = load(storage);
  state.settings.colorMode = 'pattern';
  state.settings.mazeActor = 'murang';
  record(state, { id: 'color', mode: 'normal:pattern', score: 700, level: 4, time: 1000, accuracy: 1, combo: 2 });
  record(state, { id: 'grid', mode: 'normal:mix', score: 450, level: 2, time: 1000, accuracy: 1, combo: 1 });
  save(storage, state);
  const loaded = load(storage);
  assert.deepEqual(loaded.games.color.modes, { normal: { best: 980, level: 9 }, 'normal:pattern': { best: 700, level: 4 } });
  assert.equal(loaded.games.grid.modes['normal:mix'].best, 450);
  assert.equal(loaded.version, 1);
  assert.equal(loaded.recent.at(-1).date, 1);
  assert.equal(loaded.settings.colorMode, 'pattern');
  assert.equal(loaded.settings.mazeActor, 'murang');
  assert.equal(loaded.settings.sound, false);
  assert.equal(loaded.settings.effects, 0.35);
  assert.equal(loaded.tutorials.color, true);
});

test('audio-only memory has identical visuals for different notes', () => {
  const sound = get('sound');
  const round = sound.create(1, seeded(123));
  const view = (cue, visual) => sound.view(round, 'memory', { cue, visual, pressed: -1 });
  assert.equal(view(1, false), view(2, false));
  assert.notEqual(view(1, true), view(2, true));
});

test('card time, attempt limits, lock, and perfect bonus reward first-pass recall', () => {
  const card = get('cards');
  const limits = [10000, 18000, 23000, 28000, 49000];
  for (const [index, level] of [1, 4, 7, 10, 13].entries()) {
    const round = card.create(level, seeded(42));
    const pairs = round.deck.length / 2;
    assert.equal(round.limit, limits[index]);
    assert.equal(round.allowance, pairs + 2);
    assert.equal(card.create(level, seeded(42), { difficulty: 'easy' }).allowance, pairs + 4);
    assert.equal(card.create(level, seeded(42), { difficulty: 'hard' }).allowance, pairs + 1);
  }
  const matchAll = (round) => {
    let result;
    for (const face of new Set(round.deck)) {
      round.deck.forEach((value, index) => {
        if (value === face) result = card.act(round, String(index));
      });
    }
    return result;
  };
  const perfect = matchAll(card.create(1, seeded(42)));
  assert.equal(perfect.perfect, true);
  const imperfection = card.create(1, seeded(42));
  const wrong = imperfection.deck.findIndex((face) => face !== imperfection.deck[0]);
  card.act(imperfection, '0');
  assert.equal(card.act(imperfection, '0'), undefined);
  assert.equal(card.act(imperfection, String(wrong)).clearAfter, 425);
  assert.equal(card.act(imperfection, '2'), undefined);
  assert.equal(imperfection.moves, 1);
  imperfection.open = [];
  const better = matchAll(imperfection);
  assert.equal(better.perfect, false);
  assert.ok(better.bonus < perfect.bonus && better.accuracy < perfect.accuracy);
  assert.equal(imperfection.errors, 1);

  const hard = card.create(4, seeded(42), { difficulty: 'hard' });
  const other = hard.deck.findIndex((face) => face !== hard.deck[0]);
  for (let attempt = 0; attempt < hard.allowance; attempt++) {
    card.act(hard, '0');
    const result = card.act(hard, String(other));
    assert.equal(result.result, attempt === hard.allowance - 1 ? 'fail' : undefined);
    hard.open = [];
  }
});

test('instrument difficulty has fixed pitches, safe timing bounds and wider easy intervals', () => {
  const sound = get('sound');
  const easy = sound.create(1, seeded(42), { difficulty: 'easy' });
  assert.deepEqual(easy.keys, [0, 2, 4, 7]);
  assert.equal(easy.tone, 650);
  assert.equal(easy.beat, 950);
  const semitones = [0, 2, 4, 5, 7, 9, 11, 12];
  for (let level = 1; level < 35; level++) {
    const round = sound.create(level, seeded(level), { difficulty: 'easy' });
    assert.ok(round.beat - round.tone >= 155 && round.tone >= 310);
    const line = round.target.map((index) => semitones[round.keys[index]]);
    assert.ok(line.slice(1).every((value, index) => Math.abs(value - line[index]) >= 4));
  }
  assert.deepEqual(sound.create(4, seeded(42), { difficulty: 'hard' }).keys, [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('rebalanced ranked modes never replace earlier rulesets', () => {
  const adapter = { getItem: () => JSON.stringify({
    version: 1, settings: { instrument: 'guitar', instrumentVolume: .35 },
    games: { cards: { modes: { normal: { best: 900, level: 3 }, 'normal:v3': { best: 272, level: 2 } } },
      sound: { modes: { 'normal:audio': { best: 310, level: 2 }, 'normal:audio:v3': { best: 624, level: 4 } } } },
  }) };
  const state = load(adapter);
  assert.equal(state.settings.instrument, 'guitar');
  assert.equal(state.games.cards.modes.normal.best, 900);
  assert.equal(state.games.cards.modes[modeKey('normal', 'cards')].best, 272);
  assert.equal(state.games.sound.modes['normal:audio'].best, 310);
  assert.equal(state.games.sound.modes[modeKey('normal', 'sound', false)].best, 624);
});
