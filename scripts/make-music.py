"""Generate a season's background loop, public/assets/music_<season>.mp3 (fixed seed, numpy + ffmpeg).

winter: slow Am-F-C-G pad, music-box melody on the A minor pentatonic scale, soft felt-piano bass.
spring: brighter D-A-Bm-G pad, kalimba-like plucked melody on the D major pentatonic scale over a flowing
        arpeggio (meltwater), the same felt bass, and a rare, faint bird call.
Both use the same instruments and reverb, and fold the reverb tail back onto the start so the loop is seamless.
Run: python3 scripts/make-music.py [winter|spring]   (winter is the default)"""
import subprocess, sys
import numpy as np

SEASON = sys.argv[1] if len(sys.argv) > 1 else "winter"
if SEASON not in ("winter", "spring"):
    sys.exit("season must be winter or spring")
SR = 32000
BPM = 66 if SEASON == "winter" else 76
BEAT = 60 / BPM
BARS = 16                       # 4 times through the 4-chord progression
LEN = int(SR * BEAT * 4 * BARS)  # exact loop length in samples
rng = np.random.default_rng(7 if SEASON == "winter" else 11)
out = np.zeros((2, LEN + SR * 6))  # extra room for tails, folded back onto the start


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def add(buf, start, sig, pan=0.0):
    n = min(len(sig), buf.shape[1] - start)
    l, r = (1 - pan) / 2 + 0.5 - 0.25, (1 + pan) / 2 + 0.5 - 0.25
    buf[0, start:start + n] += sig[:n] * (1 - max(pan, 0))
    buf[1, start:start + n] += sig[:n] * (1 + min(pan, 0))


def env(n, a, d, s, r_len=0):
    t = np.arange(n) / SR
    e = np.minimum(t / a, 1.0) * (s + (1 - s) * np.exp(-t / d))
    if r_len:
        e[-r_len:] *= np.linspace(1, 0, r_len)
    return e


def pad(midi, dur):
    n = int(SR * dur)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for det in (-0.07, 0.0, 0.08):
        f = hz(midi) * 2 ** (det / 12)
        sig += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    e = np.minimum(t / 1.6, 1) * np.minimum((dur - t) / 1.8, 1)
    return sig * e * 0.05


def bell(midi, dur=3.0):
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = hz(midi)
    sig = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 3)
           + 0.15 * np.sin(2 * np.pi * 3.01 * f * t) * np.exp(-t * 6))
    return sig * np.exp(-t * 1.5) * np.minimum(t / 0.004, 1) * 0.09


def felt(midi, dur=3.5):
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = hz(midi)
    sig = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 2)
    return sig * np.exp(-t * 0.9) * np.minimum(t / 0.01, 1) * 0.16


def pluck(midi, dur=1.6):
    """Kalimba-like pluck: a bright attack, an inharmonic tine partial that dies fast, a soft body."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = hz(midi)
    sig = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t * 18)
           + 0.2 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 5))
    return sig * np.exp(-t * 2.6) * np.minimum(t / 0.002, 1) * 0.085


def bird(dur=0.16):
    """One faint chirp: a quick upward sweep with a little warble."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = 2600 + 1500 * (t / dur) + 120 * np.sin(2 * np.pi * 38 * t)
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(phase) * np.sin(np.pi * t / dur) ** 2 * 0.018


BAR = BEAT * 4


def winter():
    # chords (midi) per bar pair: Am, F, C, G
    CH = [([57, 60, 64], 45), ([53, 57, 60], 41), ([48, 55, 64], 48), ([55, 59, 62], 43)]
    for bar in range(BARS):
        notes, bass = CH[(bar // 1) % 4]
        start = int(bar * BAR * SR)
        for m in notes:
            add(out, start, pad(m, BAR * 1.15), pan=rng.uniform(-0.4, 0.4))
        add(out, start, felt(bass), 0.0)
        add(out, start + int(BEAT * 2 * SR), felt(bass + 7, 2.5) * 0.6, 0.0)

    # melody: A minor pentatonic, sparse, with call-and-answer phrasing and rests
    SCALE = [69, 72, 74, 76, 79, 81, 84]  # A4 C5 D5 E5 G5 A5 C6
    motif = [(0, 4), (1.5, 2), (3, 3), (4.5, 2), (6, 4)]
    pos = 3
    for bar in range(BARS):
        if bar % 4 == 3 and bar % 8 != 7:
            continue  # breathe
        if bar < 2:
            continue  # intro is just the pad
        for beat, idx_step in motif:
            if rng.random() < 0.3:
                continue
            pos = int(np.clip(pos + rng.choice([-2, -1, 1, 2]), 0, len(SCALE) - 1))
            t0 = int((bar * 4 + beat) * BEAT * SR)
            add(out, t0, bell(SCALE[pos]), pan=rng.uniform(-0.5, 0.5))


def spring():
    # chords (midi) per bar: D, A, Bm, G, with a felt bass on beats 1 and 3
    CH = [([62, 66, 69], 38), ([61, 64, 69], 45), ([62, 66, 71], 47), ([59, 62, 67], 43)]
    for bar in range(BARS):
        notes, bass = CH[bar % 4]
        start = int(bar * BAR * SR)
        for m in notes:
            add(out, start, pad(m, BAR * 1.15) * 0.8, pan=rng.uniform(-0.4, 0.4))
        add(out, start, felt(bass), 0.0)
        add(out, start + int(BEAT * 2 * SR), felt(bass + 7, 2.5) * 0.55, 0.0)
        # meltwater: a quiet arpeggio of the chord in eighth notes, from bar 2
        if bar >= 2:
            arp = notes + [notes[1] + 12, notes[2] + 12, notes[1] + 12, notes[2], notes[1]]
            for k, m in enumerate(arp):
                add(out, start + int(k * BEAT / 2 * SR), pluck(m, 1.2) * 0.45, pan=-0.35 + 0.1 * (k % 4))

    # melody: D major pentatonic, short phrases with rests, a little busier than winter
    SCALE = [74, 76, 78, 81, 83, 86, 88]  # D5 E5 F#5 A5 B5 D6 E6
    motif = [0, 0.5, 1.5, 2, 3, 3.5]
    pos = 2
    for bar in range(BARS):
        if bar < 4 or bar % 4 == 3:
            continue  # intro, and a breath at the end of each phrase
        for beat in motif:
            if rng.random() < 0.35:
                continue
            pos = int(np.clip(pos + rng.choice([-2, -1, 1, 1, 2]), 0, len(SCALE) - 1))
            t0 = int((bar * 4 + beat) * BEAT * SR)
            add(out, t0, pluck(SCALE[pos]), pan=rng.uniform(0.0, 0.5))

    # two faint bird calls, high and far away
    for bar, beat in ((5, 2.5), (13, 1.0)):
        t0 = int((bar * 4 + beat) * BEAT * SR)
        for k in range(3):
            add(out, t0 + int(k * 0.21 * SR), bird(), pan=0.6)


winter() if SEASON == "winter" else spring()


# reverb: a few feedback combs plus a gentle low-pass
def comb(x, delay, fb):
    y = x.copy()
    for i in range(delay, len(y)):
        y[i] += fb * y[i - delay]
    return y

def reverb(ch):
    wet = sum(comb(ch, int(SR * d), 0.62) for d in (0.0297, 0.0371, 0.0411, 0.0437)) / 4
    # one-pole low pass
    a = 0.35
    for i in range(1, len(wet)):
        wet[i] = a * wet[i] + (1 - a) * wet[i - 1]
    return ch * 0.6 + wet * 0.9

for c in range(2):
    out[c] = reverb(out[c])
    out[c] = np.convolve(out[c], np.ones(8) / 8, mode="same")  # soften

# fold the tail back onto the start so the loop is seamless
loop = out[:, :LEN].copy()
tail = out[:, LEN:]
loop[:, :tail.shape[1]] += tail[:, :LEN]
loop /= np.max(np.abs(loop)) / 0.8
pcm = (loop.T * 32767).astype("<i2").tobytes()
cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-",
       "-codec:a", "libmp3lame", "-b:a", "96k", f"public/assets/music_{SEASON}.mp3"]
subprocess.run(cmd, input=pcm, check=True)
print(f"wrote public/assets/music_{SEASON}.mp3, {LEN / SR:.1f}s")
