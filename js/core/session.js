import { difficulties, roundPoints } from './math.js?v=0.3';

const achievements = [5, 10, 20];
const replayBeat = 520;

export class Session {
  constructor(game, options, audio, changes, finish, now = () => performance.now()) {
    this.game = game;
    this.options = options;
    this.audio = audio;
    this.changes = changes;
    this.finish = finish;
    this.now = now;
    this.level = options.practice ? 1 : difficulties[options.difficulty].start;
    this.hearts = 3;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.successes = 0;
    this.failures = 0;
    this.accuracySum = 0;
    this.inputTotal = 0;
    this.total = 0;
    this.paused = false;
    this.newRound();
    this.interval = setInterval(() => this.tick(), 32);
  }

  get isolated() { return this.game.id === 'sound'; }

  newRound() {
    this.round = this.game.create(this.level, Math.random, this.options);
    this.cue = -1;
    this.lastCue = -1;
    this.pressed = -1;
    this.cardDelay = 0;
    this.perfect = false;
    this.warned = false;
    this.audio.focus?.(false, false);
    this.setPhase('ready', 3000);
    this.lastCount = 3;
    if (this.combo) this.audio.effect('level');
    this.audio.effect('count3', this.combo ? .32 : 0);
  }

  setPhase(phase, limit) {
    this.phase = phase;
    this.limit = limit;
    this.elapsed = 0;
    this.previous = this.now();
  }

  beginMemory() {
    const factor = difficulties[this.options.difficulty].time;
    const duration = this.isolated ? this.round.memory : this.round.beat
      ? this.round.target.length * Math.max(275, Math.round(this.round.beat * factor)) + 320
      : Math.max(1150, this.round.memory * factor);
    this.setPhase('memory', duration);
    this.audio.focus?.(this.isolated, true);
    if (this.isolated) this.scheduleAnswer(this.round.tone, this.round.beat, .21);
    else {
      this.audio.effect('memory');
      if (this.game.id === 'grid') this.audio.effect('tile', .20);
      if (this.game.id === 'objects') this.audio.effect('reveal', .20);
    }
  }

  beginInput() {
    this.cue = -1;
    this.setPhase('input', this.round.limit);
    if (!this.isolated) {
      this.audio.focus?.(false, false);
      this.audio.effect('conceal');
      this.audio.effect('input', .18);
    }
  }

  scheduleAnswer(tone, beat, offset) {
    this.audio.playAnswers?.(this.options.bank, this.round.target.map((index) => this.round.keys[index]), tone, beat, offset);
  }

  updateCue(offset, beat, tone) {
    const time = this.elapsed - offset;
    const slot = Math.floor(time / beat);
    const lit = slot >= 0 && slot < this.round.target.length && time % beat < tone;
    const cue = lit ? this.round.target[slot] : -1;
    if (lit && slot !== this.lastCue && !this.isolated) this.audio.sequenceKey?.(cue);
    if (lit) this.lastCue = slot;
    if (cue === this.cue) return false;
    this.cue = cue;
    return true;
  }

  tick() {
    if (this.paused || this.phase === 'ended') return;
    const instant = this.now();
    const delta = Math.max(0, instant - this.previous);
    this.previous = instant;
    this.elapsed += delta;
    this.total += delta;
    let repaint = false;

    switch (this.phase) {
      case 'ready': {
        const count = Math.max(1, Math.ceil((this.limit - this.elapsed) / 1000));
        if (this.elapsed >= this.limit) {
          this.audio.effect('start');
          this.setPhase('start', 620);
          repaint = true;
        } else if (count !== this.lastCount) {
          this.lastCount = count;
          this.audio.effect(`count${count}`);
          repaint = true;
        }
        break;
      }
      case 'start':
        if (this.elapsed >= this.limit) {
          this.beginMemory();
          repaint = true;
        }
        break;
      case 'memory':
        if (this.elapsed >= this.limit) {
          this.cue = -1;
          if (this.round.cover) {
            this.audio.effect('conceal');
            this.setPhase('cover', this.round.cover);
          } else this.beginInput();
          repaint = true;
        } else if (this.round.beat) {
          const beat = this.isolated ? this.round.beat : Math.max(275,
            Math.round(this.round.beat * difficulties[this.options.difficulty].time));
          repaint = this.updateCue(210, beat, this.round.tone ?? beat * .67);
        }
        break;
      case 'cover':
        if (this.elapsed >= this.limit) {
          this.beginInput();
          repaint = true;
        }
        break;
      case 'input':
        if (this.elapsed >= this.limit) {
          this.resolve(false, this.game.accuracy(this.round));
          return;
        }
        if (this.game.id === 'cards' && !this.warned && this.limit - this.elapsed <= 3000) {
          this.warned = true;
          this.audio.effect('low');
        }
        if (this.cardDelay && this.elapsed >= this.cardDelay) {
          this.cardDelay = 0;
          this.round.open = [];
          repaint = true;
        }
        if (this.pressed >= 0 && this.elapsed >= this.pressedUntil) {
          this.pressed = -1;
          repaint = true;
        }
        break;
      case 'fail':
      case 'success':
        if (this.elapsed >= this.limit) {
          const completed = this.phase === 'success' && this.level >= difficulties[this.options.difficulty].finish;
          if (!this.hearts || this.options.practice || completed) {
            this.end();
            return;
          }
          if (this.phase === 'success') this.level++;
          this.newRound();
          repaint = true;
        } else if (this.phase === 'fail' && this.isolated) {
          repaint = this.updateCue(900, replayBeat, 315);
        }
        break;
    }
    this.changes(repaint);
  }

  act(action) {
    if (this.phase !== 'input' || this.paused) return;
    this.tick();
    if (this.phase !== 'input') return;
    const result = this.game.act(this.round, action);
    if (!result) return;
    if (result.sound) this.audio.effect(result.sound);
    if (result.note !== undefined) {
      this.pressed = result.note;
      this.pressedUntil = this.elapsed + 160;
      if (this.isolated) {
        if (this.options.bank) this.audio.sample(this.options.bank, this.round.keys[result.note],
          this.audio.context.currentTime, result.result ? 230 : 350, true);
      } else this.audio.sequenceKey?.(result.note);
    }
    if (result.clearAfter) this.cardDelay = this.elapsed + result.clearAfter;
    if (result.result) this.resolve(result.result === 'success', result.accuracy, result);
    else this.changes(true);
  }

  resolve(success, accuracy, { perfect = false, bonus = 0, sound } = {}) {
    if (this.phase !== 'input') return;
    this.accuracySum += accuracy;
    this.inputTotal += Math.min(this.elapsed, this.round.limit);
    this.audio.focus?.(false, true);
    const delay = this.isolated ? .25 : sound ? .11 : 0;
    if (success) {
      this.successes++;
      this.combo++;
      this.maxCombo = Math.max(this.combo, this.maxCombo);
      this.perfect = perfect;
      this.gain = roundPoints({ level: this.level, difficulty: this.options.difficulty, accuracy,
        elapsed: this.elapsed, limit: this.round.limit, combo: this.combo, weight: this.game.weight }) + bonus;
      this.score += this.gain;
      const fx = achievements.includes(this.combo) ? 'combo' : perfect ? 'perfect'
        : this.game.id === 'maze' ? 'arrive' : this.game.id === 'color' ? 'palette' : 'success';
      this.audio.effect(fx, delay);
    } else {
      this.failures++;
      this.combo = 0;
      this.hearts--;
      this.audio.effect('fail', delay);
      this.audio.effect('heart', delay + .32);
    }
    this.cue = -1;
    this.lastCue = -1;
    const replay = !success && this.isolated;
    this.setPhase(success ? 'success' : 'fail', success ? 1250 : replay ? 1050 + this.round.target.length * replayBeat : 1850);
    if (replay) this.scheduleAnswer(315, replayBeat, .9);
    this.changes(true);
  }

  togglePause(paused = !this.paused) {
    if (this.phase === 'ended' || this.paused === paused) return;
    if (paused) {
      this.tick();
      if (this.phase === 'ended') return;
      this.audio.stop();
    }
    this.paused = paused;
    this.previous = this.now();
    if (!paused && this.isolated && this.phase === 'memory') this.beginMemory();
    if (!paused && this.isolated && this.phase === 'fail') {
      this.elapsed = 0;
      this.cue = -1;
      this.scheduleAnswer(315, replayBeat, .9);
    }
    this.changes(true);
  }

  end() {
    if (this.phase === 'ended') return;
    this.dispose();
    this.phase = 'ended';
    const rounds = this.successes + this.failures;
    this.finish({ id: this.game.id, mode: this.options.mode, score: this.score, level: this.level,
      successes: this.successes, failures: this.failures, accuracy: rounds ? this.accuracySum / rounds : 0,
      combo: this.maxCombo, input: rounds ? this.inputTotal / rounds : 0, time: this.total });
  }

  dispose() {
    clearInterval(this.interval);
    this.audio.stop({ immediate: false });
  }
}
