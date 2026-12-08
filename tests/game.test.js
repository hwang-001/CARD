import test from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../js/games/index.js';
import { adjacent, directions } from '../js/games/maze.js';
import { Session } from '../js/core/session.js';
import { KEY, load, record, save } from '../js/core/storage.js';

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
