"""Soundtrack of the St James’ Park film: the song (48 kHz stereo) with stadium sounds under it, all synthesised here.
Usage: python soundtrack.py film.wav song.wav page.wav
page.wav goes on after the film with the whole song, for the free walk."""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR, DUR = 48000, 107.5
N = int(SR * DUR)
rng = np.random.default_rng(1892)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
FIN = 93.9                                                             # the finale begins
GOALS = [21, 10, 7, 5]
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tone = lambda L: np.arange(int(L * SR)) / SR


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


def keys(m, t, g, pan=0, L=1.6):
    x, f = tone(L), hz(m)
    s = np.sin(2 * np.pi * f * x + 1.5 * np.exp(-x * 7) * np.sin(2 * np.pi * f * x)) * np.exp(-x * 3.2) + .16 * np.sin(2 * np.pi * f * 4 * x) * np.exp(-x * 14)
    put(s * env(len(x), .003, .3), t, g, pan, .42)


def noise_sweep(t, L, f0, f1, g, up=True, rev=.4):
    """Band of noise gliding between two pitches: whooshes and risers."""
    n, bl = int(L * SR), 2048
    x, out, win = rng.normal(size=(n, 2)), np.zeros((n, 2)), np.hanning(bl * 2)
    for i in range(0, n - bl * 2, bl):
        q = i / n
        f = f0 * (f1 / f0) ** (q if up else np.sin(q * np.pi))
        out[i:i + bl * 2] += np.fft.irfft(np.fft.rfft(x[i:i + bl * 2], axis=0) * np.exp(-(np.log(np.fft.rfftfreq(bl * 2, 1 / SR) + 1) - np.log(f)) ** 2 / .5)[:, None], axis=0) * win[:, None]
    q = np.linspace(0, 1, n)
    e = q ** 2.2 * np.minimum(1, (1 - q) * 30) if up else np.sin(q * np.pi) ** 2
    put(out * e[:, None] * np.stack([1 - .55 * q, .45 + .55 * q], 1), t, g, rev=rev)


def boom(t, g, f=44, d=2.6, rev=.6):
    x = tone(2.2)
    s = np.sin(2 * np.pi * (f * x + 60 * (1 - np.exp(-x * 16)) / 16)) * np.exp(-x * d) + filt(rng.normal(size=len(x)), "lowpass", 380) * np.exp(-x * 5) * 1.6
    put(s * env(len(x), .002, .5), t, g, 0, rev)


def crowd():
    """Many voices far away: noise in the vowel bands, breathing slowly; swells where the stadium would cheer."""
    n = np.stack([filt(rng.normal(size=N), "bandpass", [280, 900]) + filt(rng.normal(size=N), "bandpass", [900, 2300]) * .55 for _ in range(2)], 1)
    t = np.arange(N) / SR
    slow = np.interp(t, np.arange(0, DUR + 1, .17), 1 + .28 * filt(rng.normal(size=int((DUR + 1) / .17) + 1), "lowpass", SR * .2))
    pts = [(0, 0), (5.5, 0), (8.6, .32), (18.4, .28), (20, .8), (22, .36), (34, .30), (44, .34), (55, .32), (57.6, .65), (59.4, 1), (62, .45), (71, .36), (72.7, .7), (76, .4), (88.6, .35), (90.6, .85), (93.5, .45), (99.4, .4), (100.7, 1), (103.2, .75), (106, .35), (107.5, 0)]
    return n * (slow * np.interp(t, *zip(*pts)))[:, None] * .032


# ---- sounds locked to the picture (times: src/tour.js)
for s in [9.0, 18.6, 27.2, 34.6, 44.8, 55.4, 63.2, 71.5, 81.0, 88.8]:
    noise_sweep(s - 1.7, 1.75, 260, 3400, .30); boom(s, .20)
noise_sweep(3.4, 4.6, 300, 1700, .26, up=False)                        # over the letters and the roofs into the bowl
x = tone(8.2)                                                          # helicopter: blades chop the air about 11 times a second
beat = np.maximum(0, np.sin(2 * np.pi * 11.2 * x)) ** 5
chop = filt(rng.normal(size=len(x)), "lowpass", 520) * (.25 + 2.6 * beat) + .8 * np.sin(2 * np.pi * 56 * x) * beat + .035 * np.sin(2 * np.pi * 930 * x)
put(chop * np.exp(-((x - 3.5) / 1.9) ** 2), .1, .085, -.1, .25)
wind = np.stack([filt(rng.normal(size=int(6 * SR)), "bandpass", [140, 620]) for _ in range(2)], 1); u = tone(6)
put(wind * (np.interp(u, [0, .5, 4, 6], [.3, 1, .8, 0]) * (.7 + .3 * np.sin(2 * np.pi * .23 * u)))[:, None], 0, .030, rev=.1)
for i in range(900):                                                   # seats turning over at both ends
    s = tone(.03); put(filt(rng.normal(size=len(s)), "bandpass", [1100, 4200]) * np.exp(-s * 170), (19.1, 88.8)[i % 2] + 2.3 * rng.beta(1.6, 1.8), .045 * rng.uniform(.4, 1), rng.uniform(-.9, .9), .2)
for i in range(6):                                                     # banners unrolling
    noise_sweep(34.7 + i * .62, .8, 900, 300, .09, up=False); noise_sweep(80.0 + i * .28, .8, 900, 300, .09, up=False)
for i in range(12):                                                    # months growing
    keys(66 + [0, 2, 4, 7, 9][i % 5] + 12 * (i // 5), 71.7 + i * .07, .016, -.6 + .11 * i, .6)
for i in range(3):                                                     # three numbers landing
    boom(44.8 + i * 1.9 + .32, .30, 52, 5, .5)
for i, n in enumerate(GOALS):                                          # scorers rising, a note for every goal
    for g in range(n):
        keys(74 + [0, 2, 4, 7, 9][g % 5] + 12 * min(2, g // 12), 55.75 + i * .32 + 1.5 * (1 - (1 - (g + 1) / n) ** (1 / 3)), .012, -.6 + .4 * i, .35)
noise_sweep(FIN + .2, 6.2, 180, 5200, .34)                             # lights rise from the stands and become "2027"
boom(FIN + 6.42, .32, 40, 1.9, .9)
for i in range(40):                                                    # fireworks: thump, then crackle
    t = FIN + 4.8 + i * .26 + rng.random() * .2 + .35
    if t > DUR - 1:
        break
    p, g = rng.uniform(-.8, .8), rng.uniform(.5, 1) * (.6 if t < FIN + 6.4 else 1)
    boom(t, .085 * g, rng.uniform(48, 70), 6, .8)
    for _ in range(26):
        s = tone(.02); put(filt(rng.normal(size=len(s)), "highpass", 2600) * np.exp(-s * 260), t + .35 + rng.gamma(2, .22), .030 * g * rng.uniform(.3, 1), np.clip(p + rng.normal() * .2, -1, 1), .35)
dry += crowd()

# ---- room, song, level
L = int(2.8 * SR); q = np.arange(L) / SR
ir = np.stack([filt(rng.normal(size=L), "bandpass", [180, 6500]) for _ in range(2)], 1) * (np.exp(-q * 2.3) * np.minimum(1, q / .018))[:, None]
ir /= np.sqrt((ir ** 2).sum(0))
mix = filt(dry + np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in (0, 1)], 1) * .75, "highpass", 34)
song = wavfile.read(sys.argv[2])[1] / 32768 * 10 ** (3.6 / 20)
# 120 bpm, a bar is 2 s. The song's quiet opening goes with the river; its beat (14.48 s) comes in at 8.3, when the camera drops into the bowl.
# At 92.3 it jumps from bar 42 to bar 71 (both F), the quiet run-up, so that the drop of bar 75 meets the finished "2027" (100.3).
# Bar 96 is the end: from there the free walk goes back to bar 0. All joins lie 15 ms before a beat.
A, CUT, B, ZERO, END, X = 6.18, 92.285, 156.465, 14.465, 206.465, int(.012 * SR)
at = lambda s: int(round(s * SR))
bed, up = np.zeros((N, 2)), np.sin(np.linspace(0, np.pi / 2, 2 * X))[:, None]
i, a, b = at(CUT), at(A), at(B)
song[:at(ZERO)] *= np.interp(np.arange(at(ZERO)) / SR, [0, ZERO - .9, ZERO - .05], 10 ** (np.array([6.5, 6.5, 0]) / 20))[:, None]
bed[:i + X] = song[a:a + i + X]; bed[:int(.25 * SR)] *= np.linspace(0, 1, int(.25 * SR))[:, None]; bed[i - X:i + X] *= up[::-1]
last = song[a + i - at(.5):a + i] * np.sin(np.linspace(0, np.pi, at(.5)))[:, None]     # the voice that is cut off rings out in the room
ring = np.stack([fftconvolve(last[:, c], ir[:, c]) for c in (0, 1)], 1); bed[i - at(.5):i - at(.5) + len(ring)] += .42 * ring[:N - i + at(.5)]
tail = song[b - X:b - X + N - i + X].copy(); tail[:2 * X] *= up; bed[i - X:] += tail
mix += .5 * filt(mix, "highpass", 900, 1)
mix = bed + mix * (.052 / np.sqrt((mix[9 * SR:62 * SR] ** 2).mean()))
soft = lambda v: np.where(np.abs(v) < .7, v, np.sign(v) * (.7 + .16 * np.tanh((np.abs(v) - .7) / .16)))
out = lambda p, v: wavfile.write(p, SR, (soft(v) * 32767).astype(np.int16))
e, z, end = b + N - i, at(ZERO), at(END)                                # where the song stands when the film ends
start = song[z - X:e].copy(); start[:2 * X] *= up; echo = song[end - X:]; start[:len(echo)] += echo     # the last chord dies away under the new beginning
out(sys.argv[3], np.concatenate([mix, song[e:end - X], start]))
mix[-int(1.9 * SR):] *= np.cos(np.linspace(0, np.pi / 2, int(1.9 * SR)))[:, None]
out(sys.argv[1], mix)
print("song joined at", CUT, "free walk loops from", DUR)
