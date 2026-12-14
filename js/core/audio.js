// Notes are MIDI pitches rendered with short layered envelopes and transient percussion.
const effects = {
  tap: [[79, 0, .05, 'triangle']],
  select: [[72, 0, .09, 'triangle'], [79, .055, .14, 'sine']],
  count3: [[60, 0, .11, 'triangle']],
  count2: [[64, 0, .11, 'triangle']],
  count1: [[67, 0, .13, 'triangle']],
  start: [[72, 0, .16, 'triangle'], [84, .06, .22, 'sine']],
  memory: [[69, 0, .15, 'sine'], [76, .065, .18, 'triangle']],
  conceal: [[64, 0, .15, 'sine'], [57, .08, .13, 'triangle']],
  input: [[74, 0, .08, 'triangle'], [78, .075, .09, 'triangle']],
  tile: [[81, 0, .14, 'sine'], [93, 0, .08, 'sine', .25]],
  actor: [[72, 0, .06, 'triangle'], [84, .045, .1, 'sine']],
  card: [[0, 0, .11, 'paper'], [72, .02, .054, 'sine', .22]],
  mismatch: [[62, 0, .07, 'triangle'], [59, .055, .095, 'sine']],
  match: [[76, 0, .12, 'sine'], [83, .065, .18, 'triangle']],
  keypad: [[71, 0, .053, 'triangle'], [83, 0, .034, 'sine', .15]],
  submit: [[67, 0, .05, 'triangle'], [74, .03, .09, 'sine']],
  step: [[0, 0, .08, 'step'], [53, 0, .047, 'sine', .4]],
  arrive: [[65, 0, .14, 'triangle'], [72, .06, .14, 'triangle'], [81, .12, .2, 'sine']],
  path: [[54, 0, .10, 'triangle'], [49, .085, .09, 'triangle']],
  reveal: [[0, 0, .16, 'paper'], [74, .055, .13, 'sine']],
  discover: [[81, 0, .09, 'triangle'], [88, .055, .10, 'sine', .55]],
  color: [[78, 0, .075, 'sine']],
  paint: [[66, 0, .06, 'triangle'], [78, .025, .08, 'sine', .52]],
  palette: [[69, 0, .085, 'triangle'], [74, .04, .12, 'triangle'], [81, .11, .17, 'sine']],
  low: [[57, 0, .065, 'triangle'], [57, .13, .12, 'triangle']],
  success: [[72, 0, .16, 'triangle'], [76, .07, .18, 'sine'], [79, .14, .21, 'triangle']],
  fail: [[61, 0, .14, 'triangle'], [55, .10, .17, 'sine']],
  heart: [[43, 0, .19, 'sine'], [0, .025, .14, 'step', .50]],
  combo: [[72, 0, .12, 'triangle'], [79, .06, .14, 'triangle'], [84, .12, .17, 'triangle'], [88, .18, .24, 'sine']],
  perfect: [[76, 0, .14, 'triangle'], [83, .08, .18, 'sine'], [88, .15, .24, 'triangle'], [95, .20, .22, 'sine', .32]],
  level: [[67, 0, .12, 'triangle'], [74, .08, .14, 'triangle'], [79, .14, .17, 'sine']],
  end: [[64, 0, .20, 'sine'], [60, .12, .24, 'sine'], [55, .24, .18, 'triangle']],
  high: [[72, 0, .19, 'triangle'], [76, .08, .17, 'triangle'], [79, .16, .19, 'triangle'], [84, .23, .30, 'sine']],
};

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const url = (kind, id) => new URL(`../../assets/audio/${kind}/${id}.mp3?v=0.3`, import.meta.url);

export class ArcadeAudio {
  context;
  voices = new Set();
  files = new Map();
  retiring = new Set();
  musicTrack;
  desired;
  silent = false;
  ducked = false;
  revision = 0;
  quietAt = 0;

  constructor(settings) { this.settings = settings; }

  async unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return false;
    try {
      if (!this.context) {
        this.context = new Context();
        this.master = this.context.createDynamicsCompressor();
        this.master.threshold.value = -13;
        this.master.ratio.value = 3;
        this.master.connect(this.context.destination);
        this.buses = Object.fromEntries(['music', 'effects', 'notes'].map((name) => {
          const gain = this.context.createGain();
          gain.connect(this.master);
          return [name, gain];
        }));
        this.noise = this.context.createBuffer(1, 8192, this.context.sampleRate);
        const wave = this.noise.getChannelData(0);
        const seed = globalThis.crypto.getRandomValues(new Uint16Array(wave.length));
        for (let index = 0; index < wave.length; index++) wave[index] = seed[index] / 32768 - 1;
      }
      if (this.context.state !== 'running') await this.context.resume();
      this.levels();
      return this.context.state === 'running';
    } catch {
      return false;
    }
  }

  levels() {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.buses.music.gain.setTargetAtTime((this.settings.sound ? this.settings.music : 0) * (this.ducked ? .45 : 1), now, .045);
    this.buses.effects.gain.setTargetAtTime(this.settings.sound && !this.silent ? this.settings.effects : 0, now, .018);
    this.buses.notes.gain.setTargetAtTime(this.settings.notes ? this.settings.instrumentVolume : 0, now, .018);
  }

  load(kind, id) {
    const key = `${kind}/${id}`;
    if (this.files.has(key)) return this.files.get(key);
    const promise = fetch(url(kind, id), { signal: AbortSignal.timeout?.(12000) })
      .then((response) => {
        if (!response.ok) throw new Error(`Audio HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((bytes) => this.context.decodeAudioData(bytes))
      .catch((error) => { this.files.delete(key); throw error; });
    this.files.set(key, promise);
    if (kind === 'music') {
      const tracks = [...this.files.keys()].filter((entry) => entry.startsWith('music/'));
      if (tracks.length > 3) this.files.delete(tracks[0]);
    }
    return promise;
  }

  async prepareInstrument(instrument) {
    if (!this.context) return false;
    try {
      const bank = await this.load('instruments', instrument);
      return bank.duration >= 7.85;
    } catch {
      return false;
    }
  }

  voice(source, bus, start, duration, amplitude, position = 0, filter) {
    const envelope = this.context.createGain();
    const peak = Math.max(.0002, amplitude);
    const attack = bus === 'notes' ? .006 : .008;
    const sustain = bus === 'notes' ? .85 : .35;
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(peak, start + attack);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, peak * sustain), start + duration * .68);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    if (filter) {
      source.connect(filter);
      filter.connect(envelope);
    } else source.connect(envelope);
    envelope.connect(this.buses[bus]);
    const voice = { source, envelope, bus, start, ends: start + duration };
    this.voices.add(voice);
    source.onended = () => {
      this.voices.delete(voice);
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
      if (this.lastKey === voice) this.lastKey = undefined;
    };
    source.start(start, position);
    source.stop(voice.ends + .002);
    return voice;
  }

  cut(voice, seconds = .02) {
    if (!voice) return;
    const now = this.context.currentTime;
    const { source, envelope, start, ends } = voice;
    if (ends <= now) return;
    try {
      if (start <= now) {
        envelope.gain.cancelScheduledValues(now);
        envelope.gain.setTargetAtTime(.0001, now, Math.max(.001, seconds / 3));
      }
      source.stop(start > now ? now : Math.min(ends, now + seconds));
    } catch { /* A source can finish while its ended event is queued. */ }
  }

  effect(name, delay = 0) {
    if (!this.settings.sound || this.silent || this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    const active = [...this.voices].filter((voice) => voice.bus === 'effects');
    for (const voice of active.slice(0, Math.max(0, active.length - 7))) this.cut(voice);
    for (const [pitch, time, duration, shape, level = 1] of effects[name] ?? []) {
      const start = now + delay + time;
      if (pitch === 0) {
        const source = this.context.createBufferSource();
        source.buffer = this.noise;
        const filter = this.context.createBiquadFilter();
        filter.type = shape === 'paper' ? 'bandpass' : 'lowpass';
        filter.frequency.value = shape === 'paper' ? 2900 : 450;
        this.voice(source, 'effects', start, duration, level * .20, 0, filter);
      } else {
        const source = this.context.createOscillator();
        source.frequency.value = hz(pitch);
        source.type = shape;
        this.voice(source, 'effects', start, duration, level * .19);
      }
    }
  }

  sequenceKey(index) {
    if (!this.settings.sound || this.silent || this.context?.state !== 'running') return;
    this.cut(this.lastSequenceKey);
    const source = this.context.createOscillator();
    source.type = index % 2 ? 'triangle' : 'sine';
    source.frequency.value = hz([60, 65, 69, 72, 76, 79, 83, 88][index]);
    this.lastSequenceKey = this.voice(source, 'effects', this.context.currentTime, .17, .24);
  }

  sample(bank, pitch, start, length, exclusive = false) {
    if (!this.settings.notes || this.context?.state !== 'running') return;
    if (exclusive) this.cut(this.lastKey);
    const source = this.context.createBufferSource();
    source.buffer = bank;
    // Banks store every note at an integral second with a silent guard between samples.
    const voice = this.voice(source, 'notes', start, Math.min(.75, length / 1000), .84, pitch);
    if (exclusive) this.lastKey = voice;
  }

  async bank(instrument) {
    return this.load('instruments', instrument);
  }

  playAnswers(bank, pitches, tone, beat, offset = .21) {
    if (!bank || !this.settings.notes || this.context?.state !== 'running') return;
    const start = this.context.currentTime + offset;
    pitches.forEach((pitch, index) => this.sample(bank, pitch, start + index * beat / 1000, tone));
  }

  music(track, { immediate = false } = {}) {
    if (!this.settings.sound || !this.settings.music || this.context?.state !== 'running') track = undefined;
    if (!this.context || this.desired === track && !immediate) return;
    this.desired = track;
    const revision = ++this.revision;
    this.fadeMusic(immediate ? 0 : .21);
    if (!track) return;
    this.load('music', track).then((buffer) => {
      if (revision !== this.revision || !this.settings.sound || !this.settings.music) return;
      const source = this.context.createBufferSource();
      const gain = this.context.createGain();
      const now = this.context.currentTime;
      const start = Math.max(now, this.quietAt);
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      gain.connect(this.buses.music);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.linearRampToValueAtTime(.84, start + .33);
      const track = { source, gain, start, end: Infinity };
      source.onended = () => {
        this.retiring.delete(track);
        if (this.musicTrack === track) this.musicTrack = undefined;
        source.disconnect();
        gain.disconnect();
      };
      source.start(start);
      this.musicTrack = track;
    }).catch(() => {
      if (revision === this.revision) this.desired = undefined;
    });
  }

  fadeMusic(seconds) {
    const now = this.context.currentTime;
    const current = this.musicTrack;
    this.musicTrack = undefined;
    if (current) this.retiring.add(current);
    for (const track of this.retiring) {
      if ((track !== current && seconds) || track.end <= now) continue;
      const { source, gain, start } = track;
      const stop = start > now ? now : now + seconds;
      if (start <= now) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(.0001, stop);
      }
      source.stop(stop);
      track.end = stop;
    }
    this.quietAt = Math.max(now, ...[...this.retiring].map((track) => track.end));
  }

  focus(silent, ducked) {
    if (this.silent === silent && this.ducked === ducked) return;
    this.silent = silent;
    this.ducked = ducked;
    if (silent) {
      this.music(undefined, { immediate: true });
      for (const voice of this.voices) if (voice.bus === 'effects') this.cut(voice, 0);
    }
    this.levels();
  }

  stop({ notes = true, immediate = true } = {}) {
    this.music(undefined, { immediate });
    for (const voice of this.voices) if (notes || voice.bus !== 'notes') this.cut(voice, immediate ? .015 : .03);
  }
}
