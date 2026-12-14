"""Render the v0.3 score and instrument banks. Requires NumPy and FFmpeg."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
import math
import subprocess

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
REVISION = '044fab8e1456bfafc5776e86dfd6bb8697149aef'
SOURCE = f'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/{REVISION}/FluidR3_GM'
RATE = 32000
KEYS = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5']
INSTRUMENTS = {
    'piano': 'acoustic_grand_piano',
    'xylophone': 'xylophone',
    'marimba': 'marimba',
    'guitar': 'acoustic_guitar_nylon',
    'music-box': 'music_box',
    'bells': 'glockenspiel',
}
EXTRA = {'ep': 'electric_piano_1', 'bass': 'acoustic_bass', 'vibes': 'vibraphone',
         'strings': 'string_ensemble_1', 'flute': 'flute', 'harp': 'orchestral_harp',
         'pluck': 'pizzicato_strings', 'synth': 'lead_2_sawtooth'}

MAJOR = [0, 2, 4, 5, 7, 9, 11]
MINOR = [0, 2, 3, 5, 7, 8, 10]
# BPM, tonic, scale, progression, lead, backing, groove, two recurring melodic cells.
TRACKS = {
    'home': (106, 62, MAJOR, [0, 4, 5, 3, 0, 2, 3, 4], 'vibes', 'guitar', 'swing',
             [[0, 2, 4, 2, 6, 4], [4, 6, 7, 6, 2, 1]]),
    'games': (123, 65, MAJOR, [0, 1, 2, 4, 0, 5, 3, 4], 'marimba', 'ep', 'bounce',
              [[0, 4, 6, 7, 4, 2], [2, 4, 6, 8, 4, 1]]),
    'grid': (98, 57, MINOR, [0, 5, 2, 6, 0, 3, 5, 6], 'ep', 'synth', 'pulse',
             [[0, 4, 7, 9, 7, 4], [2, 6, 9, 11, 6, 2]]),
    'sequence': (131, 60, MAJOR, [0, 0, 3, 4, 0, 5, 3, 4], 'xylophone', 'ep', 'arcade',
                 [[0, 2, 4, 7, 6, 4], [7, 4, 2, 0, 4, 6]]),
    'cards': (111, 67, MAJOR, [0, 3, 1, 4, 2, 5, 1, 4], 'music-box', 'pluck', 'swing',
              [[2, 0, 2, 4, 6, 4], [4, 6, 4, 2, 0, 1]]),
    'number': (84, 57, MINOR, [0, 2, 5, 3, 0, 6, 5, 6], 'piano', 'ep', 'minimal',
               [[0, 4, 2, 7, 4, 2], [4, 2, 0, 6, 4, 2]]),
    'maze': (109, 62, MINOR, [0, 0, 5, 3, 0, 2, 5, 6], 'flute', 'strings', 'march',
             [[0, 4, 4, 7, 6, 4], [2, 4, 6, 9, 7, 6]]),
    'objects': (101, 60, MINOR, [0, 3, 1, 4, 0, 5, 1, 4], 'pluck', 'vibes', 'sneak',
                [[0, 7, 4, 3, 4, 2], [4, 2, 1, 4, 6, 4]]),
    'color': (120, 63, MAJOR, [0, 4, 5, 3, 2, 5, 1, 4], 'synth', 'ep', 'pulse',
              [[0, 2, 4, 7, 9, 7], [4, 6, 7, 11, 9, 6]]),
    'sound': (88, 60, MAJOR, [0, 2, 3, 4, 5, 2, 1, 4], 'piano', 'harp', 'minimal',
              [[0, 2, 4, 6, 4, 2], [4, 7, 9, 7, 4, 1]]),
    'result': (104, 65, MAJOR, [0, 2, 3, 4, 0, 5, 1, 4], 'piano', 'vibes', 'bounce',
               [[0, 4, 7, 6, 4, 2], [2, 4, 6, 7, 9, 7]]),
    'record': (122, 60, MAJOR, [0, 3, 0, 4, 5, 3, 4, 0], 'bells', 'harp', 'march',
               [[0, 2, 4, 7, 9, 7], [4, 7, 9, 11, 7, 4]]),
}

TIMING = {'swing': [0, .67, 1.5, 2, 2.67, 3.5], 'bounce': [0, .5, 1.25, 2, 2.75, 3.5],
          'pulse': [0, .75, 1.5, 2.25, 3, 3.5], 'arcade': [0, .5, 1, 1.75, 2.5, 3.25],
          'minimal': [0, .75, 1.5, 2.25, 3, 3.5], 'march': [0, .75, 1.5, 2, 3, 3.5],
          'sneak': [0, .75, 1.75, 2.25, 3, 3.75]}


def download(job):
    instrument, note = job
    name = (INSTRUMENTS | EXTRA)[instrument]
    with urlopen(f'{SOURCE}/{name}-mp3/{note}.mp3', timeout=30) as response:
        data = response.read()
    decoded = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-ar', str(RATE), '-ac', '1', '-f', 'f32le', 'pipe:1'],
        input=data, capture_output=True, check=True,
    )
    sample = np.frombuffer(decoded.stdout, dtype='<f4')
    attack = int(np.flatnonzero(abs(sample) > .003)[0])
    return job, sample[max(0, attack - 8):]


def encode(path, samples, bitrate):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE),
                    '-ac', '1' if samples.ndim == 1 else '2', '-i', 'pipe:0', '-codec:a',
                    'libmp3lame', '-b:a', bitrate, str(path)],
                   input=np.asarray(samples, dtype='<f4').tobytes(), check=True)


def balance(sample, target, peak=.75):
    rms = np.sqrt(np.mean(sample[:RATE // 4] ** 2))
    return sample * min(target / max(.001, rms), peak / max(.001, np.max(abs(sample))))


def envelope(sample, release):
    sample[:160] *= np.linspace(0, 1, 160)
    sample[-release:] *= np.linspace(1, 0, release)
    return sample


def bank(samples, instrument):
    # Each slot starts on an exact second. 150 ms of trailing silence isolates neighboring notes.
    output = np.zeros((len(KEYS), RATE), dtype=np.float32)
    for index, note in enumerate(KEYS):
        normalized = balance(samples[instrument, note][:int(RATE * .85)], .145)
        output[index, :len(normalized)] = envelope(normalized, RATE // 12)
    encode(ROOT / 'instruments' / f'{instrument}.mp3', output.ravel(), '80k')


def pitch(key, degree, scale):
    octave, index = divmod(degree, 7)
    return key + octave * 12 + scale[index]


def render(samples, name, track):
    bpm, tonic, scale, progression, lead, backing, groove, motifs = track
    unit = RATE * 60 / bpm
    output = np.zeros((round(unit * 32), 2), dtype=np.float32)
    rng = np.random.default_rng(814 + sum(map(ord, name)))

    def place(start, data, gain, pan=0):
        index = round(unit * start) % len(output)
        values = data[:, None] * np.array([math.sqrt((1-pan)/2), math.sqrt((1+pan)/2)]) * gain
        head = min(len(values), len(output) - index)
        output[index:index+head] += values[:head]
        output[:len(values)-head] += values[head:]

    def note(voice, number, start, beats, gain, pan=0):
        source = samples[voice, 'C4']
        ratio = 2 ** ((number - 60) / 12)
        timeline = np.arange(min(round(unit * beats), int(len(source) / ratio))) * ratio
        data = np.interp(timeline, np.arange(len(source)), source)
        data = envelope(balance(data, .16, .8), min(len(data)//2, 2800))
        place(start, data, gain, pan)

    def percussion(kind, start, gain):
        n = {'kick': 5200, 'rim': 3600, 'hat': 1950}[kind]
        t = np.arange(n) / RATE
        noise = rng.normal(0, .23, n)
        if kind == 'kick':
            data = np.sin(2*np.pi*(48*t + 47*.038*(1-np.exp(-t/.038)))) * np.exp(-t*25)
        else:
            data = (noise - np.append(0, noise[:-1])) * np.exp(-t * (85 if kind == 'hat' else 39))
            if kind == 'rim':
                data += np.sin(2*np.pi*274*t) * np.exp(-t*65) * .32
        place(start, envelope(data, 400), gain, .16 if kind == 'hat' else 0)

    for bar, chord in enumerate(progression):
        start = bar * 4
        motif = motifs[(bar // 2) % 2]
        for step, (offset, degree) in enumerate(zip(TIMING[groove], motif)):
            if groove == 'minimal' and step in [1, 4]:
                continue
            degree = chord + degree
            if bar in [3, 7] and step == 5:
                degree = 6 if scale is MAJOR else 0
            number = pitch(tonic, degree, scale)
            note(lead, number if number < 84 else number - 12, start + offset,
                 .73 if groove in ['minimal', 'march'] else .46, .49 if step in [0, 3] else .37, .12)
        for offset in ([0, 2.5] if groove != 'pulse' else [0, 1.5, 2, 3.25]):
            note('bass', pitch(tonic - 24, chord + (4 if offset > 2 else 0), scale), start + offset,
                 1.08, .40)
        for voice, deg in enumerate([0, 2, 4, 6]):
            offset = voice * .05 if groove in ['minimal', 'march'] else voice * .13 + .32
            note(backing, pitch(tonic - 12, chord + deg, scale), start + offset,
                 2.45 if groove in ['minimal', 'march'] else 1.25, .23 if voice < 3 else .14,
                 (-.49, .41, -.24, .29)[voice])
            if groove not in ['minimal', 'march']:
                note(backing, pitch(tonic - 12, chord + deg, scale), start + 2 + offset, .7, .16, -.25)
        if groove != 'minimal':
            for offset in ([0, 2] if groove != 'pulse' else [0, 1, 2, 3]):
                percussion('kick', start + offset, .13 if groove == 'sneak' else .18)
            for offset in [1, 3]:
                percussion('rim', start + offset, .095)
            for offset in [.5, 1.5, 2.5, 3.5]:
                percussion('hat', start + offset, .08)

    # The wraparound mix keeps instrument releases continuous across the musical loop.
    peak = max(.01, np.max(abs(output)))
    encode(ROOT / 'music' / f'{name}.mp3', output * (.78 / peak), '96k')


if __name__ == '__main__':
    jobs = [(voice, key) for voice in INSTRUMENTS for key in KEYS] + [(voice, 'C4') for voice in EXTRA]
    with ThreadPoolExecutor(max_workers=8) as pool:
        samples = dict(pool.map(download, jobs))
    for voice in INSTRUMENTS:
        bank(samples, voice)
    for name, track in TRACKS.items():
        render(samples, name, track)
