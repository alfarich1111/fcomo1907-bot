"""Soundtrack of the film, synthesised from nothing (no samples, no third-party music).
Usage: python soundtrack.py out.wav                      own music
       python soundtrack.py out.wav song.wav page.wav    a given 120 bpm song (48 kHz stereo) with the stadium sounds under it;
                                                         page.wav goes on after the film with the whole song, for the free walk
The tempo bends by a few percent so that every stop of the camera falls on a downbeat."""
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR, DUR = 48000, 107.5
N = int(SR * DUR)
rng = np.random.default_rng(1907)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
SONG = sys.argv[2] if len(sys.argv) > 2 else None
EDGE = [0, 9.0, 18.6, 27.2, 34.6, 44.8, 55.4, 61.6, 71.5, 80.6, 88.3, 93.9, 99.1, 107.5]
KIND = [0, 1, 2, 3, 4, 5, 6, 2, 4, 3, 6, 7, 8]                             # which arrangement every part of the film uses
FIN = 93.9                                                             # the finale begins
D, A, B, G = "D", "A", "B", "G"
BARS = [[(D, 4), (G, 4), (B, 4), (A, 3)], [(D, 4), (A, 4), (B, 4), (G, 4)], [(D, 4), (A, 4), (G, 4), (A, 2)], [(B, 4), (G, 4), (A, 4)],
        [(D, 4), (A, 4), (B, 4), (G, 5)], [(B, 4), (G, 4), (D, 4), (A, 4), (A, 2)], [(G, 4), (D, 4), (A, 4)], [(G, 4), (A, 4)], [(D, 4), (G, 4), (D, 6)]]
PAD = {D: [50, 57, 62, 64, 66], A: [49, 57, 61, 64, 69], B: [47, 54, 62, 66, 69], G: [43, 55, 59, 62, 69]}
ARP = {D: [62, 66, 69, 74, 76, 74, 69, 66], A: [61, 64, 69, 73, 76, 73, 69, 64], B: [62, 66, 71, 74, 78, 74, 71, 66], G: [62, 67, 71, 74, 79, 74, 71, 67]}
ROOT = {D: 38, A: 33, B: 35, G: 31}
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x, axis=0)


def put(x, t, g=1.0, pan=0.0, rev=0.2):
    i = int(t * SR)
    if i >= N or i + len(x) <= 0:
        return
    if i < 0:
        x, i = x[-i:], 0
    x = x[: N - i]
    if x.ndim == 1:
        a = (pan + 1) * np.pi / 4
        x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
    dry[i:i + len(x)] += x * g
    wet[i:i + len(x)] += x * g * rev


def env(n, a, r):
    e = np.ones(n)
    a, r = min(int(a * SR), n), min(int(r * SR), n)
    e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    e[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e


def tone(L):
    return np.arange(int(L * SR)) / SR


def pad(chord, t, L, bright, g):
    x = tone(L + 1.0)
    out = np.zeros((len(x), 2))
    for m in PAD[chord]:
        for d, p in ((-0.06, -.7), (0.0, 0), (0.07, .7)):
            f = hz(m + d)
            ph = rng.random() * 6.28
            s = sum(np.sin(2 * np.pi * f * k * x + ph * k) / k ** 1.15 / (1 + (f * k / bright) ** 3) for k in range(1, 12) if f * k < 9000)
            a = (p + 1) * np.pi / 4
            out += np.stack([s * np.cos(a), s * np.sin(a)], 1)
    out *= (env(len(x), .35, 1.0) * (1 + .06 * np.sin(2 * np.pi * .23 * (x + t))))[:, None]
    put(out, t, g * .017, rev=.5)


def keys(m, t, g, pan=0, L=1.6):
    x = tone(L)
    f = hz(m)
    s = np.sin(2 * np.pi * f * x + 1.5 * np.exp(-x * 7) * np.sin(2 * np.pi * f * x)) * np.exp(-x * 3.2)
    s += .16 * np.sin(2 * np.pi * f * 4 * x) * np.exp(-x * 14)
    put(s * env(len(x), .003, .3), t, g, pan, .42)


def bell(m, t, g, pan=0):
    x = tone(3.2)
    f = hz(m)
    s = sum(a * np.sin(2 * np.pi * f * r * x) * np.exp(-x * d) for r, a, d in ((1, 1, 1.5), (2.0, .4, 2.4), (3.01, .16, 4), (5.4, .05, 7)))
    put(s * env(len(x), .004, .5), t, g, pan, .7)


def bass(m, t, L, g):
    x = tone(L)
    f = hz(m)
    s = np.sin(2 * np.pi * f * x) + .45 * np.sin(4 * np.pi * f * x) + .2 * np.sin(6 * np.pi * f * x) + .1 * np.sin(8 * np.pi * f * x)
    put(np.tanh(s * 1.1) * env(len(x), .012, .09), t, g, 0, .03)


def kick(t, g):
    x = tone(.42)
    put(np.sin(2 * np.pi * (46 * x + 105 * (1 - np.exp(-x * 34)) / 34)) * np.exp(-x * 9) + .12 * rng.normal(size=len(x)) * np.exp(-x * 400), t, g, 0, .04)


def clap(t, g):
    x = tone(.32)
    n = filt(rng.normal(size=(len(x), 2)), "bandpass", [900, 5200])
    e = sum(np.where(x > d, np.exp(-(x - d) * r), 0) for d, r in ((0, 120), (.011, 120), (.023, 22)))
    put(n * e[:, None], t, g, rev=.45)


def shaker(t, g, pan):
    x = tone(.09)
    put(filt(rng.normal(size=len(x)), "highpass", 6500) * np.sin(np.linspace(0, np.pi, len(x))) ** 2, t, g, pan, .1)


def noise_sweep(t, L, f0, f1, g, up=True, rev=.4):
    """Band of noise gliding between two pitches: whooshes and risers."""
    n = int(L * SR)
    x = rng.normal(size=(n, 2))
    out, bl = np.zeros((n, 2)), 2048
    win = np.hanning(bl * 2)
    for i in range(0, n - bl * 2, bl):
        q = i / n
        f = f0 * (f1 / f0) ** (q if up else np.sin(q * np.pi))
        out[i:i + bl * 2] += np.fft.irfft(np.fft.rfft(x[i:i + bl * 2], axis=0) * np.exp(-(np.log(np.fft.rfftfreq(bl * 2, 1 / SR) + 1) - np.log(f)) ** 2 / .5)[:, None], axis=0) * win[:, None]
    q = np.linspace(0, 1, n)
    e = q ** 2.2 * np.minimum(1, (1 - q) * 30) if up else np.sin(q * np.pi) ** 2
    pan = np.stack([1 - .55 * q, .45 + .55 * q], 1)
    put(out * e[:, None] * pan, t, g, rev=rev)


def boom(t, g, f=44, d=2.6, rev=.6):
    x = tone(2.2)
    s = np.sin(2 * np.pi * (f * x + 60 * (1 - np.exp(-x * 16)) / 16)) * np.exp(-x * d)
    n = filt(rng.normal(size=len(x)), "lowpass", 380) * np.exp(-x * 5) * 1.6
    put((s + n) * env(len(x), .002, .5), t, g, 0, rev)


def crowd():
    """Many voices far away: noise in the vowel bands, breathing slowly; swells where the stadium would cheer."""
    n = np.stack([filt(rng.normal(size=N), "bandpass", [280, 900]) * 1.0 + filt(rng.normal(size=N), "bandpass", [900, 2300]) * .55 for _ in range(2)], 1)
    t = np.arange(N) / SR
    slow = np.interp(t, np.arange(0, DUR + 1, .17), 1 + .28 * filt(rng.normal(size=int((DUR + 1) / .17) + 1), "lowpass", SR * .2))
    pts = [(0, 0), (4.5, 0), (8, .30), (18.2, .26), (19.6, .75), (22, .34), (34, .28), (44, .32), (55, .30), (57.6, .62), (59.4, .95), (62, .45), (71, .36), (72.5, .7), (76, .4), (88.8, .35), (90.8, .8), (93.5, .45), (98, .4), (99.5, 1.0), (102.5, .75), (106, .35), (107.5, 0)]
    return n * (slow * np.interp(t, *zip(*pts)))[:, None] * .030


# ---- music
for part, si in enumerate([] if SONG else KIND):
    bars, t0, t1 = BARS[si], EDGE[part], EDGE[part + 1]
    beat = (t1 - t0) / sum(b for _, b in bars)
    t, k = t0, 0
    bright = [900, 1500, 1800, 1700, 2100, 1300, 2300, 1700, 3000][si]
    for bi, (c, nb) in enumerate(bars):
        L = nb * beat
        last = si == 8 and bi == 2
        pad(c, t, L if not last else L - .9, bright, [.9, .85, .85, .9, .9, 1.0, .9, 1.1, 1.35][si])
        if si > 0:                                                    # bass
            if si in (5, 7) or last:
                bass(ROOT[c], t, L * .96 if not last else 3.2, .10)
            else:
                for q, l in ((0, 1.4), (1.5, .45), (2.5, .45), (3, .9)):
                    if q < nb:
                        bass(ROOT[c], t + q * beat, min(l, nb - q) * beat, .10)
        for e in range(nb * 2):                                       # arpeggio in quavers
            if si == 0 and bi == 0 and e % 2 or last and e > 5:
                continue
            a = ARP[c][e % 8]
            v = (.050 if si in (0, 5) else .062) * (1.15 if e % 4 == 0 else .85 + .1 * rng.random())
            keys(a, t + e * beat / 2, v, (-.45, .45)[e % 2])
            keys(a + 12, t + (e + 1.5) * beat / 2, v * .22, (.6, -.6)[e % 2], 1.0)
        for e in range(nb):                                           # drums
            tb = t + e * beat
            if si in (1, 2, 3, 4, 6):
                if e % 2 == 0:
                    kick(tb, .30)
                if e % 4 == 2:
                    kick(tb + beat / 2, .18)
                if e % 2 == 1 and (si > 1 or bi > 1):
                    clap(tb, .17)
                for s in range(4 if si in (4, 6) else 2):
                    shaker(tb + s * beat / (4 if si in (4, 6) else 2), .042 * (1 if s % 2 else .55), .35)
            elif si == 5:
                if e % 4 == 0:
                    kick(tb, .34)
                if e % 4 == 3:
                    kick(tb + beat / 2, .2)
            elif si == 7:
                for s in range(2 if bi == 0 else 4):
                    clap(tb + s * beat / (2 if bi == 0 else 4), .02 + .075 * (k + s / 4) / 8)
            elif si == 8 and not last:
                if e % 4 in (0, 3):
                    kick(tb, .32)
                if e % 4 == 2:
                    clap(tb, .22)
                shaker(tb, .04, .35), shaker(tb + beat / 2, .05, .35)
            k += 1
        t += L
    if si in (1, 2, 3, 4, 6, 8):                                      # tune on bells, one phrase per stop
        for q, m in {1: [(0, 78), (1.5, 76), (2, 74), (4, 76), (6, 69), (8, 74), (9.5, 76), (10, 78), (12, 79), (14, 78)], 2: [(0, 81), (2, 78), (4, 76), (6, 73), (8, 74), (10, 71), (12, 73)],
                     3: [(0, 78), (1.5, 78), (2, 81), (4, 79), (6, 74), (8, 76)], 4: [(0, 78), (2, 81), (4, 76), (6, 81), (8, 74), (10, 78), (12, 79), (14, 83)],
                     6: [(0, 83), (2, 79), (4, 81), (6, 78), (8, 76), (9, 78), (10, 81)], 8: [(0, 86), (1.5, 85), (2, 81), (3, 78), (4, 83), (5.5, 81), (6, 79), (8, 81), (10, 86)]}[si]:
            bell(m, t0 + q * beat, .085 if si != 8 else .11, (-.25, .25)[int(q) % 2])

# ---- picture-locked sound
for s in EDGE[1:7] + [64.0, 71.5, 81.0, 89.0]:
    noise_sweep(s - 1.7, 1.75, 260, 3400, .30)
    boom(s, .20)
noise_sweep(4.6, 3.6, 300, 1500, .24, up=False)                        # over the letters and up to the stand
x = tone(5.2)                                                          # seaplane passing
prop = np.sign(np.sin(2 * np.pi * np.cumsum(np.interp(x, [0, 2.2, 3.0, 5.2], [92, 92, 80, 78])) / SR)) * .5 + .6 * np.sin(2 * np.pi * 46 * x)
put(filt(prop, "lowpass", 620) * np.exp(-((x - 2.5) / 1.1) ** 2), 4.6, .055, .2, .3)
sea = np.stack([filt(rng.normal(size=int(7 * SR)), "bandpass", [180, 1100]) for _ in range(2)], 1); u = tone(7)
put(sea * (np.interp(u, [0, .4, 4, 7], [.4, 1, .8, 0]) * (.55 + .45 * np.sin(2 * np.pi * .42 * u) ** 2))[:, None], 0, .050, rev=.1)
for i in range(840):                                                   # seats flipping in the mosaic
    s = tone(.03); put(filt(rng.normal(size=len(s)), "bandpass", [1100, 4200]) * np.exp(-s * 170), (18.9, 89.0)[i % 2] + 1.9 * rng.beta(1.6, 1.8), .045 * rng.uniform(.4, 1), rng.uniform(-.9, .9), .2)
for i in range(6):                                                     # banners unrolling
    noise_sweep(34.7 + i * .28, .8, 900, 300, .09, up=False)
    noise_sweep(80.7 + i * .28, .8, 900, 300, .09, up=False)
for i in range(12):                                                    # months growing
    keys(66 + [0, 2, 4, 7, 9][i % 5] + 12 * (i // 5), 71.7 + i * .075, .02, -.8 + .145 * i, .5)
for i in range(3):                                                     # stone numerals landing
    boom(44.8 + i * 1.5 + .32, .30, 52, 5, .5)
for i in range(4):                                                     # scorers rising
    for g in range([23, 15, 12, 10][i]):
        keys(74 + [0, 2, 4, 7, 9][g % 5] + 12 * (g // 10), 55.75 + i * .32 + 1.5 * (1 - (1 - (g + 1) / [23, 15, 12, 10][i]) ** (1 / 3)), .012, -.6 + .4 * i, .35)
noise_sweep(FIN + .2, 5.0, 180, 5200, .34)                                 # drones: "2026" becomes "2027"
boom(FIN + (5.1 if SONG else 5.2), .32, 40, 1.9, .9)
for i in range(40):                                                    # fireworks: thump, then crackle
    t = FIN + 3.4 + i * .26 + rng.random() * .2 + .35
    if t > DUR - 1:
        break
    p, g = rng.uniform(-.8, .8), rng.uniform(.5, 1) * (.6 if t < FIN + 5 else 1)
    boom(t, .085 * g, rng.uniform(48, 70), 6, .8)
    for _ in range(26):
        s = tone(.02); put(filt(rng.normal(size=len(s)), "highpass", 2600) * np.exp(-s * 260), t + .35 + rng.gamma(2, .22), .030 * g * rng.uniform(.3, 1), np.clip(p + rng.normal() * .2, -1, 1), .35)
dry += crowd()

# ---- room, glue, level
L = int(2.8 * SR); q = np.arange(L) / SR
ir = np.stack([filt(rng.normal(size=L), "bandpass", [180, 6500]) for _ in range(2)], 1) * (np.exp(-q * 2.3) * np.minimum(1, q / .018))[:, None]
ir /= np.sqrt((ir ** 2).sum(0))
rev = np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
mix = filt(dry + rev * .75, "highpass", 34)
if SONG:
    song = wavfile.read(SONG)[1] / 32768 * 10 ** (-5.6 / 20)
    # first drop (32.0 s in the song) on the scoreboard, second drop (176.0 s) on the finished "2027"; joined on a beat under the boom
    A, CUT, B, X = 23.0, 94.0, 171.0, int(.03 * SR)
    i, a, b = int(CUT * SR), int(A * SR), int(B * SR)
    bed = np.zeros((N, 2)); up = np.sin(np.linspace(0, np.pi / 2, 2 * X))[:, None]
    bed[:i + X] = song[a:a + i + X]; bed[i - X:i + X] *= up[::-1]
    tail = song[b - X:b - X + N - i + X].copy(); tail[:2 * X] *= up; bed[i - X:] += tail
    bed[:SR // 2] *= np.linspace(0, 1, SR // 2)[:, None] ** 2
    mix += .5 * filt(mix, "highpass", 900, 1)
    mix = bed + mix * (.052 / np.sqrt((mix[9 * SR:62 * SR] ** 2).mean()))
    soft = lambda v: np.where(np.abs(v) < .7, v, np.sign(v) * (.7 + .16 * np.tanh((np.abs(v) - .7) / .16)))
    out = lambda p, v: wavfile.write(p, SR, (soft(v) * 32767).astype(np.int16))
    e = b + N - i                                                        # where the song stands when the film ends
    out(sys.argv[3], np.concatenate([mix, song[e:int(224.6 * SR)], song[:e]]))
    mix[-int(1.9 * SR):] *= np.cos(np.linspace(0, np.pi / 2, int(1.9 * SR)))[:, None]
    out(sys.argv[1], mix)
    sys.exit(print("song joined at", CUT, "free walk loops from", DUR))
mix += .55 * filt(mix, "highpass", 700, 1) + .8 * filt(mix, "highpass", 2600, 1)       # small speakers need the top end
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.9) * .8)
t = np.arange(N) / SR
mix *= (np.interp(t, [0, .25, DUR - 1.8, DUR], [0, 1, 1, 0]))[:, None]
mix *= .84 / np.abs(mix).max()
wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
print("peak %.2f rms %.1f dB" % (np.abs(mix).max(), 20 * np.log10(np.sqrt((mix ** 2).mean()))))
