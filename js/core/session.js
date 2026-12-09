import { difficulties, roundPoints } from './math.js?v=0.2';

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
    this.previous = now();
    this.paused = false;
    this.newRound(true);
    this.interval = setInterval(() => this.tick(), 32);
  }

  newRound(first = false) {
    this.round = this.game.create(this.level, Math.random, this.options);
    this.cue = -1;
    this.lastCue = -1;
    this.pressed = -1;
    this.cardDelay = 0;
    this.setPhase('ready', first ? 3000 : 1050);
    this.lastCount = 0;
    this.audio.effect(first ? 'start' : 'level');
  }

  setPhase(phase, limit) {
    this.phase = phase;
    this.limit = limit;
    this.elapsed = 0;
    this.previous = this.now();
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
          const factor = difficulties[this.options.difficulty].time;
          const duration = this.round.beat
            ? this.round.target.length * Math.max(275, Math.round(this.round.beat * factor)) + 320
            : Math.max(1150, this.round.memory * factor);
          this.setPhase('memory', duration);
          repaint = true;
        } else if (count !== this.lastCount) {
          this.lastCount = count;
          this.audio.effect('count');
          repaint = true;
        }
        break;
      }
      case 'memory':
        if (this.elapsed >= this.limit) {
          this.cue = -1;
          if (this.round.cover) this.setPhase('cover', this.round.cover);
          else this.setPhase('input', this.round.limit);
          repaint = true;
        } else if (this.round.beat) {
          const beat = Math.max(275, Math.round(this.round.beat * difficulties[this.options.difficulty].time));
          const offset = this.elapsed - 210;
          const slot = Math.floor(offset / beat);
          const shouldLight = slot >= 0 && slot < this.round.target.length && offset % beat < beat * 0.67;
          const cue = shouldLight ? this.round.target[slot] : -1;
          if (shouldLight && slot !== this.lastCue) {
            this.lastCue = slot;
            this.audio.note(cue, this.game.id === 'sound');
          }
          if (cue !== this.cue) {
            this.cue = cue;
            repaint = true;
          }
        }
        break;
      case 'cover':
        if (this.elapsed >= this.limit) {
          this.setPhase('input', this.round.limit);
          repaint = true;
        }
        break;
      case 'input':
        if (this.elapsed >= this.limit) {
          this.resolve(false, this.game.accuracy(this.round));
          return;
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
        } else if (this.phase === 'fail' && this.game.id === 'sound' && this.elapsed >= 550) {
          const slot = Math.floor((this.elapsed - 550) / 330);
          if (slot < this.round.target.length && slot !== this.lastCue) {
            this.lastCue = slot;
            this.cue = this.round.target[slot];
            this.audio.note(this.cue, true);
            repaint = true;
          }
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
      this.pressedUntil = this.elapsed + 155;
      this.audio.note(result.note, this.game.id === 'sound');
    }
    if (result.clearAfter) this.cardDelay = this.elapsed + result.clearAfter;
    if (result.result) this.resolve(result.result === 'success', result.accuracy);
    else this.changes(true);
  }

  resolve(success, accuracy) {
    if (this.phase !== 'input') return;
    this.accuracySum += accuracy;
    this.inputTotal += Math.min(this.elapsed, this.round.limit);
    if (success) {
      this.successes++;
      this.combo++;
      this.maxCombo = Math.max(this.combo, this.maxCombo);
      this.gain = roundPoints({ level: this.level, difficulty: this.options.difficulty, accuracy,
        elapsed: this.elapsed, limit: this.round.limit, combo: this.combo, weight: this.game.weight });
      this.score += this.gain;
      this.audio.effect([5, 10, 20].includes(this.combo) ? 'combo' : 'success');
    } else {
      this.failures++;
      this.combo = 0;
      this.hearts--;
      this.audio.effect('fail');
    }
    this.cue = -1;
    this.lastCue = -1;
    const replay = !success && this.game.id === 'sound';
    this.setPhase(success ? 'success' : 'fail', success ? 1250 : replay ? 750 + this.round.target.length * 330 : 1850);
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
    if (!paused) this.audio.music(this.game.id !== 'sound');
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
    this.audio.stop();
  }
}
