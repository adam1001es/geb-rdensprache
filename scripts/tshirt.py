"""Zieht der Avatar-Figur ein T-Shirt an. Hände, Unterarme und Gesicht bleiben Original.

Rumpf und Hintergrund stehen in allen Videos still. MediaPipe liefert Schulter und Ellbogen für
die Ärmel. Ein kleines, nur für diese Figur trainiertes Netz (tshirt-maske.tflite) sagt je
Bildpunkt, ob dort Hand oder Unterarm vor dem Körper ist. Diese Punkte werden nie verändert.

Braucht: pip install mediapipe opencv-python-headless tensorflow-cpu, dazu die Modelle
hand_landmarker.task und pose_landmarker_heavy.task von MediaPipe.
Aufruf: python tshirt.py <modell-ordner> <ausgabe-ordner> <video.mp4> …
"""
import os, subprocess, sys
import cv2, numpy as np

N = 540                                   # Arbeits- und Ausgabegröße
K = N / 1080
HEM = 0.70                                # Ärmellänge: Anteil Schulter → Ellbogen
BOX = (slice(200, 440), slice(90, 450))   # Ausschnitt für das Netz
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)

def seg(p, q):
    """Abstand jedes Bildpunkts zur Strecke p–q, Lage t entlang und seitlicher Versatz."""
    d = q - p; L2 = max(float(d @ d), 1.0); L = L2 ** .5
    t = ((xx - p[0]) * d[0] + (yy - p[1]) * d[1]) / L2
    c = np.clip(t, 0, 1)
    dist = np.hypot(xx - p[0] - c * d[0], yy - p[1] - c * d[1])
    side = ((xx - p[0]) * d[1] - (yy - p[1]) * d[0]) / L
    return dist, t, side

def smooth(a, s=1.2):
    r = int(3 * s); w = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); w /= w.sum()
    p = np.pad(a, [(r, r)] + [(0, 0)] * (a.ndim - 1), 'edge')
    return np.stack([np.tensordot(w, p[i:i + 2 * r + 1], 1) for i in range(len(a))])

def read(path):
    c = cv2.VideoCapture(path); fps = c.get(cv2.CAP_PROP_FPS); out = []
    while True:
        ok, x = c.read()
        if not ok: return out, fps
        out.append(x)

class Detect:
    def __init__(self, models):
        import mediapipe as mp
        from mediapipe.tasks import python as P
        from mediapipe.tasks.python import vision as V
        self.mp = mp
        self.p = V.PoseLandmarker.create_from_options(V.PoseLandmarkerOptions(
            base_options=P.BaseOptions(model_asset_path=os.path.join(models, 'pose_landmarker_heavy.task'))))
    def __call__(self, frames):
        """Arme [Bild, Seite, Schulter/Ellbogen/Handgelenk, xy]. Seite 0 = im Bild links."""
        n = len(frames); arm = np.full((n, 2, 3, 2), np.nan)
        for i, f in enumerate(frames):
            q = self.p.detect(self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=cv2.cvtColor(f, cv2.COLOR_BGR2RGB))).pose_landmarks
            if q:
                a = np.array([[l.x * N, l.y * N] for l in q[0]]); arm[i, 0] = a[[12, 14, 16]]; arm[i, 1] = a[[11, 13, 15]]
        v = arm.reshape(n, -1)
        for j in range(v.shape[1]):     # Lücken zwischen Bildern füllen
            g = ~np.isnan(v[:, j])
            if g.any(): v[:, j] = np.interp(np.arange(n), np.where(g)[0], v[g, j])
        return smooth(arm)

class Mask:
    """Wahrscheinlichkeit „Hand oder Unterarm“ je Bildpunkt, über drei Bilder geglättet."""
    def __init__(self, path, template):
        os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')
        import tensorflow as tf
        self.i = tf.lite.Interpreter(path, num_threads=1); self.i.allocate_tensors()
        self.a, self.b = self.i.get_input_details()[0]['index'], self.i.get_output_details()[0]['index']
        self.T = cv2.resize(template, (N, N), interpolation=cv2.INTER_AREA)[BOX].astype(np.float32)
    def __call__(self, frames):
        out = np.zeros((len(frames), N, N), np.float32)
        for k, f in enumerate(frames):
            x = cv2.resize(f, (N, N), interpolation=cv2.INTER_AREA)[BOX].astype(np.float32)
            self.i.set_tensor(self.a, np.concatenate([x / 127.5 - 1, np.clip((x - self.T) / 48, -2, 2)], -1)[None]); self.i.invoke()
            out[k][BOX] = 1 / (1 + np.exp(-self.i.get_tensor(self.b)[0, ..., 0]))
        p = np.concatenate([out[:1], out, out[-1:]])
        return np.maximum(out * .999, p[:-2] * .15 + p[1:-1] * .7 + p[2:] * .15)

def fabric(seed=3):
    r = np.random.default_rng(seed)
    a = cv2.GaussianBlur(r.normal(0, 1, (N, N)).astype(np.float32), (0, 0), sigmaX=7, sigmaY=.6)
    b = cv2.GaussianBlur(r.normal(0, 1, (N, N)).astype(np.float32), (0, 0), sigmaX=22, sigmaY=1.2)
    return a / a.std() * .6 + b / b.std() * .5

ell = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
ramp = lambda v, lo, hi: np.clip((v - lo) / (hi - lo), 0, 1)

class Shirt:
    def __init__(self, template):
        self.T = cv2.resize(template, (N, N), interpolation=cv2.INTER_AREA)
        self.tex = fabric()
        self.cx, cy, ax, self.ay = 540 * K, 462 * K, 82 * K, 68 * K      # Rundhals-Ausschnitt
        self.ring = (np.sqrt(((xx - self.cx) / ax) ** 2 + ((yy - cy) / self.ay) ** 2) - 1) * self.ay
        self.below = (self.ring > 0) & (yy > 440 * K)
        L = cv2.cvtColor(self.T, cv2.COLOR_BGR2GRAY).astype(np.float32)
        skin = ((self.T[..., 2].astype(int) - self.T[..., 0] > 22) & (L > 90)).astype(np.float32)
        w = cv2.GaussianBlur(skin, (0, 0), 16); sh = cv2.GaussianBlur(L * skin, (0, 0), 16)
        sh = cv2.GaussianBlur(np.where(w > .02, sh / np.maximum(w, .02), 160).astype(np.float32), (0, 0), 6) / 165
        self.torso = (np.abs(xx - self.cx) < 128 * K) & (yy < 690 * K) & self.below
        # oben etwas Licht, unten nahtlos in das vorhandene schwarze Oberteil
        self.base = 21 + 9 * ramp(yy, 700 * K, 470 * K) * np.clip(sh, .7, 1.15)

    def frame(self, f, arm, prob):
        X = cv2.resize(f, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32)
        mx, mn = X.max(2), X.min(2)
        bg = (mx - mn < 7) & (np.abs(mn - 190) < 9)
        front = prob > .5

        paint = self.torso & ~bg
        val = self.base.copy(); hemline = np.zeros((N, N), np.float32)
        for s in (0, 1):
            S, E = arm[s, 0], arm[s, 1]
            _, t, side = seg(S, E)
            L = max(np.hypot(*(E - S)), 1)
            r = (82 - 14 * np.clip(t, 0, 1)) * K
            hem = HEM - .035 * (side / (70 * K)) ** 2             # Saum leicht gewölbt
            zone = (t < hem) & (t > -90 * K / L) & self.below
            body = zone & (np.abs(side) < r) & ~bg
            away = cv2.distanceTransform(1 - body.astype(np.uint8), cv2.DIST_L2, 3)
            sleeve = body | (zone & (away < 5.5 * K * ramp(t, .1, .55)))   # steht unten ein wenig ab
            u = np.clip(side / r, -1, 1)
            v = 15 + 25 * np.clip(1 - .6 * u ** 2 - .2 * u, 0, 1.2)
            k = ramp(t, -.1, .4) * ramp(np.abs(side), r * 1.25, r * .9)
            val = np.where(sleeve, val * (1 - k) + v * k, val)
            hemline = np.maximum(hemline, sleeve * np.clip(1.3 - np.abs(t - (hem - 12 * K / L)) * L, 0, 1))
            paint |= sleeve
        # weiche, glatte Außenkante
        soft = ramp(cv2.GaussianBlur((paint | front & self.below).astype(np.float32), (0, 0), 1.6), .3, .7)
        a = np.maximum(soft, (self.torso & ~bg).astype(np.float32)) * self.below
        a *= 1 - ramp(prob, .25, .6)
        a *= ramp(self.ring, 0, 1.5)
        val = np.where((self.ring < 13 * K) & (self.ring > 0), val * 1.22 + 2, val)
        val *= 1 - .45 * np.clip(1.4 - np.abs(self.ring - 14 * K), 0, 1) - .4 * hemline
        val = val + self.tex * 1.7
        col = np.stack([val * 1.02, val, val], -1)
        out = X * (1 - a[..., None]) + np.clip(col, 0, 255) * a[..., None]
        return np.clip(out, 0, 255).astype(np.uint8)

def process(path, out, det, mask, shirt):
    frames, fps = read(path)
    arm, prob = det(frames), mask(frames)
    res = [shirt.frame(f, arm[i], prob[i]) for i, f in enumerate(frames)]
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{N}x{N}', '-r', str(fps), '-i', '-',
        '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-threads', '1', out], stdin=subprocess.PIPE)
    p.stdin.write(b''.join(r.tobytes() for r in res)); p.stdin.close()
    if p.wait(): raise RuntimeError('ffmpeg')
    cv2.imwrite(out[:-4] + '.webp', cv2.resize(res[int(len(res) * .45)], (320, 320), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 62])

if __name__ == '__main__':
    cv2.setNumThreads(1)
    models, outdir, *vids = sys.argv[1:]
    here = os.path.dirname(os.path.abspath(__file__)); T = cv2.imread(os.path.join(here, 'tshirt-ruhebild.png'))
    det, mask, shirt = Detect(models), Mask(os.path.join(here, 'tshirt-maske.tflite'), T), Shirt(T)
    for v in vids:
        o = os.path.join(outdir, os.path.basename(v))
        if os.path.exists(o[:-4] + '.webp'): continue
        try: process(v, o, det, mask, shirt)
        except Exception as e: print('FEHLER', v, repr(e), flush=True)
    sys.stdout.flush(); os._exit(0)
