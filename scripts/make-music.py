"""Generate the background loop public/assets/music_winter.mp3 (fixed seed, numpy + ffmpeg).
Slow Am-F-C-G pad, music-box melody on the A minor pentatonic scale, soft felt-piano bass,
and a wrapped reverb tail so the loop is seamless. Run: python3 scripts/make-music.py"""
import subprocess, sys
import numpy as np

SR = 32000
BPM = 66
BEAT = 60 / BPM
BARS = 16                       # 4 times through the 4-chord progression
LEN = int(SR * BEAT * 4 * BARS)  # exact loop length in samples
rng = np.random.default_rng(7)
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


# chords (midi) per bar pair: Am, F, C, G
CH = [([57, 60, 64], 45), ([53, 57, 60], 41), ([48, 55, 64], 48), ([55, 59, 62], 43)]
BAR = BEAT * 4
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
       "-codec:a", "libmp3lame", "-b:a", "96k", "public/assets/music_winter.mp3"]
subprocess.run(cmd, input=pcm, check=True)
print(f"wrote public/assets/music_winter.mp3, {LEN / SR:.1f}s")
