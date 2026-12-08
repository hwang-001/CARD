const scale = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25];
const effects = {
  tap: [490], start: [330, 440, 660], count: [350], tile: [530], card: [420, 490], match: [550, 740],
  success: [523, 660, 784], fail: [310, 215], combo: [523, 660, 784, 1047], level: [440, 660],
  end: [440, 330, 262], high: [523, 659, 784, 880, 1047],
};

export class ArcadeAudio {
  context;
  voices = new Set();
  musicLoop;

  constructor(settings) { this.settings = settings; }

  async unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return false;
    try {
      this.context ??= new Context();
      if (this.context.state !== 'running') await this.context.resume();
      return this.context.state === 'running';
    } catch {
      return false;
    }
  }

  tone(frequency, volume, duration = 0.16, delay = 0, gameNote = false) {
    if (this.context?.state !== 'running' || !volume) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(this.context.destination);
    const voice = { oscillator, envelope, gameNote };
    this.voices.add(voice);
    oscillator.addEventListener('ended', () => {
      this.voices.delete(voice);
      oscillator.disconnect();
      envelope.disconnect();
    }, { once: true });
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  effect(name) {
    if (!this.settings.sound) return;
    effects[name]?.forEach((frequency, index) => this.tone(frequency, this.settings.effects * 0.085, 0.15, index * 0.08));
  }

  note(index, gameNote = false) {
    if (gameNote ? this.settings.notes : this.settings.sound) {
      this.tone(scale[index], gameNote ? 0.22 : this.settings.effects * 0.16, gameNote ? 0.24 : 0.17, 0, gameNote);
    }
  }

  music(enabled) {
    this.haltMusic();
    if (!enabled) return;
    let step = 0;
    const melody = [130.81, 164.81, 196, 164.81, 110, 130.81, 174.61, 130.81];
    const play = () => {
      if (this.settings.sound) this.tone(melody[step++ % melody.length], this.settings.music * 0.045, 0.56);
    };
    play();
    this.musicLoop = setInterval(play, 680);
  }

  haltMusic() {
    clearInterval(this.musicLoop);
    this.musicLoop = undefined;
  }

  stop(includeGameNotes = true) {
    this.haltMusic();
    for (const { oscillator, gameNote } of this.voices) {
      if (gameNote && !includeGameNotes) continue;
      try { oscillator.stop(); } catch { /* An ended voice is removed by its event. */ }
    }
  }
}
