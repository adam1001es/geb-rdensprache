"""Zieht der Avatar-Figur ein T-Shirt an. Hände, Unterarme und Gesicht bleiben Original.

Rumpf und Hintergrund stehen in allen Videos still. MediaPipe liefert Schulter und Ellbogen für
die Ärmel und die Fingerpunkte. Was vor dem Shirt liegt, bleibt unverändert:
- Hände: zwei kleine, nur für diese Figur trainierte Netze (tshirt-maske-a/-b.tflite): a erkennt
  Hände neben der Schulter sicherer, b trennt Hand und Brust besser. Gelernt haben sie an Händen, die vor schwarzem Stoff freigestellt und auf Brust und Arme montiert wurden.
- Unterarme: Kapsel Ellbogen → Handgelenk, deren Rand per Wasserscheide auf Bildkanten einrastet.

Braucht: pip install mediapipe opencv-python-headless tensorflow-cpu, dazu die Modelle
hand_landmarker.task und pose_landmarker_heavy.task von MediaPipe.
Aufruf: python tshirt.py <modell-ordner> <ausgabe-ordner> <video.mp4> …
"""
import os, subprocess, sys
import cv2, numpy as np

N = 540                                   # Arbeits- und Ausgabegröße
K = N / 1080
HEM = 0.70                                # Ärmellänge: Anteil Schulter → Ellbogen
REST = (268, 268)                         # Schulterhöhe in Ruhe
BOX = (slice(200, 440), slice(90, 450))   # Ausschnitt für das Netz
BONES = [(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(5,9),(9,10),(10,11),(11,12),(9,13),(13,14),(14,15),(15,16),(13,17),(17,18),(18,19),(19,20),(0,17)]
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)

ell = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
ramp = lambda v, lo, hi: np.clip((v - lo) / (hi - lo), 0, 1)
def seg(p, q):
    """Abstand jedes Bildpunkts zur Strecke p–q, Lage t entlang und seitlicher Versatz."""
    d = q - p; L2 = max(float(d @ d), 1.0); L = L2 ** .5
    t = ((xx - p[0]) * d[0] + (yy - p[1]) * d[1]) / L2
    c = np.clip(t, 0, 1)
    dist = np.hypot(xx - p[0] - c * d[0], yy - p[1] - c * d[1])
    side = ((xx - p[0]) * d[1] - (yy - p[1]) * d[0]) / L
    return dist, t, side

def cap(m, p, q, r0, r1=None):
    """Zeichnet eine dicke, sich verjüngende Linie in die Maske m."""
    r1 = r0 if r1 is None else r1
    p, q = np.asarray(p, float), np.asarray(q, float); d = q - p; L = np.hypot(*d) or 1; n = np.array([-d[1], d[0]]) / L
    f = lambda v: tuple(int(round(c * 16)) for c in v)
    cv2.circle(m, f(p), int(r0 * 16), 1, -1, cv2.LINE_8, 4); cv2.circle(m, f(q), int(r1 * 16), 1, -1, cv2.LINE_8, 4)
    cv2.fillConvexPoly(m, np.array([f(p + n * r0), f(q + n * r1), f(q - n * r1), f(p - n * r0)], np.int32), 1, cv2.LINE_8, 4)

def smooth(a, s=1.2):
    r = int(3 * s); w = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); w /= w.sum()
    p = np.pad(a, [(r, r)] + [(0, 0)] * (a.ndim - 1), 'edge')
    return np.stack([np.tensordot(w, p[i:i + 2 * r + 1], 1) for i in range(len(a))])

def read(path):
    c = cv2.VideoCapture(path); fps = c.get(cv2.CAP_PROP_FPS); out = []
    while True:
        ok, x = c.read()
        if not ok: return out, fps
        # Einzelne Bilder sind schon beim Anbieter kaputt (Hintergrund fehlt): voriges Bild wiederholen.
        e = np.concatenate([x[:80, :80].reshape(-1, 3), x[:80, -80:].reshape(-1, 3)]).astype(int)
        out.append(out[-1] if out and (abs(e.mean() - 192) > 12 or e.std() > 10) else x)

class Detect:
    def __init__(self, models):
        import mediapipe as mp
        from mediapipe.tasks import python as P
        from mediapipe.tasks.python import vision as V
        self.mp = mp
        base = lambda f: P.BaseOptions(model_asset_path=os.path.join(models, f))
        self.h = V.HandLandmarker.create_from_options(V.HandLandmarkerOptions(base_options=base('hand_landmarker.task'), num_hands=2,
            min_hand_detection_confidence=.25, min_hand_presence_confidence=.25))
        self.p = V.PoseLandmarker.create_from_options(V.PoseLandmarkerOptions(base_options=base('pose_landmarker_heavy.task')))
    def __call__(self, frames):
        """Arme [Bild, Seite, Schulter/Ellbogen/Handgelenk, xy] und Hände [Bild, Seite, 21, xy]. Seite 0 = im Bild links."""
        n = len(frames); arm = np.full((n, 2, 3, 2), np.nan); hand = np.full((n, 2, 21, 2), np.nan)
        for i, f in enumerate(frames):
            im = self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
            q = self.p.detect(im).pose_landmarks
            if not q: continue
            a = np.array([[l.x * N, l.y * N] for l in q[0]]); arm[i, 0] = a[[12, 14, 16]]; arm[i, 1] = a[[11, 13, 15]]
            hs = [np.array([[l.x * N, l.y * N] for l in h]) for h in self.h.detect(im).hand_landmarks]
            gap = lambda h, s: np.hypot(*(h[0] - arm[i, s, 2]))      # Hand gehört zum näheren Handgelenk
            if len(hs) == 2: hand[i, 0], hand[i, 1] = hs[::-1] if gap(hs[1], 0) + gap(hs[0], 1) < gap(hs[0], 0) + gap(hs[1], 1) else hs
            elif hs: hand[i, int(gap(hs[0], 1) < gap(hs[0], 0))] = hs[0]
        for a in (arm, hand):           # Lücken zwischen Bildern füllen
            v = a.reshape(n, -1)
            for j in range(v.shape[1]):
                g = ~np.isnan(v[:, j])
                if g.any(): v[:, j] = np.interp(np.arange(n), np.where(g)[0], v[g, j])
        return smooth(arm), hand

class Mask:
    """Wahrscheinlichkeit „Hand oder Unterarm“ je Bildpunkt, über drei Bilder geglättet."""
    def __init__(self, folder, template):
        os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')
        import tensorflow as tf
        self.nets = [tf.lite.Interpreter(os.path.join(folder, f'tshirt-maske-{q}.tflite'), num_threads=1) for q in 'ab']
        for i in self.nets: i.allocate_tensors()
        self.T = cv2.resize(template, (N, N), interpolation=cv2.INTER_AREA)[BOX].astype(np.float32)
        T3 = cv2.GaussianBlur(cv2.resize(template, (N, N), interpolation=cv2.INTER_AREA), (3, 3), 0)
        # Hüllkurve: Die Figur schwankt um 1–2 Bildpunkte, das soll nicht als Arm gelten.
        self.lo = cv2.erode(T3, ell(5)).astype(np.int16); self.hi = cv2.dilate(T3, ell(5)).astype(np.int16)
        self.near = 48                  # größter Abstand Handgelenk (Arm) – Handgelenk (Finger), 1080er-Bildpunkte
        self.inner = (np.abs(xx - 540 * K) < 95 * K) & (yy > 470 * K) & (yy < 690 * K)
    def net(self, x):
        x = x[BOX].astype(np.float32); x = np.concatenate([x / 127.5 - 1, np.clip((x - self.T) / 48, -2, 2)], -1)[None]; L = []
        for i in self.nets:
            i.set_tensor(i.get_input_details()[0]['index'], x); i.invoke(); L.append(i.get_tensor(i.get_output_details()[0]['index'])[0, ..., 0])
        p = np.zeros((N, N), np.float32); p[BOX] = 1 / (1 + np.exp(-np.clip(L[0], -8, 8) * .4 - np.clip(L[1], -8, 8) * .6))
        return p
    def hands(self, p, arm, hand):
        """Netz-Ergebnis, aber nur in der Nähe der Hände. Sicher erkannte Finger bleiben immer frei."""
        out, core, self.fingers = (np.zeros((N, N), np.uint8) for _ in range(3))
        for s in (0, 1):
            E, W, H = arm[s, 1], arm[s, 2], hand[s]
            wide, tight = np.zeros((N, N), np.uint8), np.zeros((N, N), np.uint8)
            if np.isnan(H).any():
                cap(wide, W, W + (W - E) / max(np.hypot(*(W - E)), 1) * 45, 48); out |= wide; continue
            size = np.clip(np.hypot(*(H[9] - H[0])) / (85 * K), .85, 1.2)
            for a, b in BONES:
                palm = b in (1, 5, 9, 13, 17)
                cap(wide, H[a], H[b], 34); cap(tight, H[a], H[b], (30 if palm else 21) * K * size)
                cap(self.fingers, H[a], H[b], 9)
            cv2.fillConvexPoly(tight, cv2.convexHull(H[[0, 1, 5, 9, 13, 17]].astype(np.int32)), 1)
            # Arm- und Handerkennung sind unabhängig. Treffen sie sich am Handgelenk, stimmen die Fingerpunkte.
            gap = np.hypot(*(H[0] - W)) / K      # neben dem Körper gibt es keine Haut zu verwechseln: großzügiger
            trust = gap < self.near or gap < 72 and abs(H[0, 0] - 540 * K) > 150 * K
            sure = trust
            # Am tätowierten Arm sitzt das Handgelenk oft zu tief. Liegt die Hand genau in Verlängerung des Unterarms, stimmt sie trotzdem.
            u, v = W - E, H[0] - W
            trust |= gap < 120 and u @ v > .84 * np.hypot(*u) * np.hypot(*v) and np.hypot(*(H[9] - W)) > np.hypot(*v)
            area = ((p > .5) & (wide > 0)).sum()
            out |= tight if sure and ((p > .5) & (tight > 0)).sum() > .55 * area else wide
            if trust:
                for a, b in BONES: cap(core, H[a], H[b], (19 if b in (1, 5, 9, 13, 17) else 14 if b < 3 else 11.5) * K * size)
                cv2.fillConvexPoly(core, cv2.convexHull(H[[0, 1, 5, 9, 13, 17]].astype(np.int32)), 1)
        return np.maximum(p * cv2.GaussianBlur(out.astype(np.float32), (0, 0), .8), cv2.GaussianBlur(core.astype(np.float32), (0, 0), .8))
    def logo(self, x):
        """Graues Unterhemd mit Logo: unverändert gegenüber dem Ruhebild und nicht hautfarben."""
        B, G, R = (x[..., c].astype(np.int16) for c in range(3))
        flesh = (R - B > 24) & (R - G > 9) & (B - G < 6)
        xb = cv2.GaussianBlur(x, (3, 3), 0).astype(np.int16)
        same = np.maximum(np.maximum(self.lo - xb, xb - self.hi), 0).max(2) <= 4
        return cv2.morphologyEx((same & ~flesh & self.inner).astype(np.uint8), cv2.MORPH_OPEN, ell(3)).astype(np.float32)
    def forearms(self, x, arm, hand):
        X = x.astype(np.float32); B, G, R = X[..., 0], X[..., 1], X[..., 2]; mx, mn = X.max(2), X.min(2)
        bg = (mx - mn < 7) & (np.abs(mn - 190) < 9); cloth = (mx < 62) & (mx - mn < 16)
        band = (G > R + 35) & (G > 70) | (B > R + 25) & (B > G + 30)       # Armband
        flesh = (R - B > 24) & (R - G > 9) & (B - G < 6)
        xb = cv2.GaussianBlur(x, (3, 3), 0).astype(np.int16)
        diff = np.maximum(np.maximum(self.lo - xb, xb - self.hi), 0).max(2)
        sure, maybe, tattoo = (np.zeros((N, N), np.uint8) for _ in range(3))
        for s in (0, 1):
            E, W = arm[s, 1], arm[s, 2] if np.isnan(hand[s]).any() else hand[s, 0]
            cap(sure, E + (W - E) * .22, W, 25 * K, 18 * K); cap(maybe, E, W, 58 * K, 36 * K)
            if s: cap(tattoo, E, W, 58 * K, 36 * K)
        grey = self.inner & ~flesh & ~band & (tattoo == 0)
        sure = (sure > 0) & ~bg & ~grey | band & (cv2.dilate(maybe, ell(9)) > 0)
        still = self.inner & (cv2.dilate((diff > 4).astype(np.uint8), ell(3)) == 0)
        no = ~((maybe > 0) | sure) | bg | ((still | grey | cloth) & ~sure)
        w = np.zeros((N, N), np.int32); w[no] = 1; w[sure] = 2; cv2.watershed(x.copy(), w)
        m = ((w == 2) | sure).astype(np.uint8)
        return cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, ell(3)), cv2.MORPH_OPEN, ell(3)).astype(np.float32)
    def __call__(self, frames, arm, hand):
        out = []
        for k, f in enumerate(frames):
            x = cv2.resize(f, (N, N), interpolation=cv2.INTER_AREA)
            p = self.net(x) * (1 - cv2.GaussianBlur(self.logo(x), (0, 0), .8))
            arms = self.forearms(x, arm[k], hand[k])
            m = np.maximum(self.hands(p, arm[k], hand[k]) * (1 - self.logo(x)), cv2.GaussianBlur(arms, (0, 0), .8))
            # Sicherung: Große Flächen, die das Netz klar als Hand sieht, nie übermalen – auch wenn die Fingerpunkte danebenliegen.
            rest = cv2.morphologyEx(((p > .6) & (m < .5)).astype(np.uint8), cv2.MORPH_OPEN, ell(11))
            n, lab, st, _ = cv2.connectedComponentsWithStats(rest)
            for j in range(1, n):
                if st[j, 4] > 350: m = np.maximum(m, p * cv2.GaussianBlur(cv2.dilate((lab == j).astype(np.float32), ell(9)), (0, 0), .8))
            n, lab, st, _ = cv2.connectedComponentsWithStats((m <= .5).astype(np.uint8), connectivity=4)
            for j in range(1, n):       # winzige Löcher schließen
                if st[j, 4] < 25: m[lab == j] = 1
            n, lab, st, _ = cv2.connectedComponentsWithStats((m > .3).astype(np.uint8))
            for j in range(1, n):       # lose Flecken entfernen (Haut oder Tattoo weit weg von Fingern und Unterarm)
                own = (lab == j) & ((self.fingers > 0) | (arms > .5))
                if st[j, 4] < 250 or st[j, 4] < 1500 and not own.any(): m[lab == j] = 0
            out.append(m)
        p = np.stack(out[:1] + out + out[-1:])
        return p[:-2] * .2 + p[1:-1] * .6 + p[2:] * .2

def fabric(seed=3):
    r = np.random.default_rng(seed)
    a = cv2.GaussianBlur(r.normal(0, 1, (N, N)).astype(np.float32), (0, 0), sigmaX=7, sigmaY=.6)
    b = cv2.GaussianBlur(r.normal(0, 1, (N, N)).astype(np.float32), (0, 0), sigmaX=22, sigmaY=1.2)
    return a / a.std() * .6 + b / b.std() * .5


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
        g = self.T.max(2).astype(int) - self.T.min(2); fig = ~((g < 7) & (np.abs(self.T.min(2).astype(int) - 190) < 9)) & (yy > 440 * K)
        self.top = np.where(fig.any(0), fig.argmax(0), N).astype(np.float32)      # Oberkante des Körpers je Spalte
        self.mid = (np.abs(xx - self.cx) < 95 * K) & (yy > 545 * K) & (yy < 690 * K)      # hier ist nie Hintergrund, nur das graue Logo
        self.torso = (np.abs(xx - self.cx) < 128 * K) & (yy < 690 * K) & self.below
        # oben etwas Licht, unten nahtlos in das vorhandene schwarze Oberteil
        self.base = 21 + 9 * ramp(yy, 700 * K, 470 * K) * np.clip(sh, .7, 1.15)

    def frame(self, f, arm, prob):
        X = cv2.resize(f, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32)
        mx, mn = X.max(2), X.min(2)
        bg = (mx - mn < 7) & (np.abs(mn - 190) < 9) & ~self.mid
        front = prob > .5

        # Über der Schulterlinie (mit den Schultern gehoben) kann kein Shirt sein – was dort ist, ist Hand oder Hintergrund.
        lift = [np.clip(REST[s] - arm[s, 0, 1], -4, 40 * K) for s in (0, 1)]
        x0, x1 = arm[0, 0, 0], arm[1, 0, 0]
        line = self.top - np.interp(np.arange(N), [x0, x1], lift) - 3
        dome = np.minimum(*[np.where(np.abs(np.arange(N) - arm[s, 0, 0]) < 78 * K, arm[s, 0, 1] - np.sqrt(np.maximum((78 * K) ** 2 - (np.arange(N) - arm[s, 0, 0]) ** 2, 0)), N) for s in (0, 1)])
        inside = (np.arange(N) > x0) & (np.arange(N) < x1)
        can = yy > np.where(inside, line, np.minimum(np.maximum(line, dome - 99), dome))[None]
        paint = self.torso & ~bg & can
        val = self.base.copy(); hemline = np.zeros((N, N), np.float32)
        for s in (0, 1):
            S, E = arm[s, 0], arm[s, 1]
            _, t, side = seg(S, E)
            L = max(np.hypot(*(E - S)), 1)
            r = (82 - 14 * np.clip(t, 0, 1)) * K
            hem = HEM - .035 * (side / (70 * K)) ** 2             # Saum leicht gewölbt
            zone = (t < hem) & (t > -90 * K / L) & self.below
            zone &= can | (t > .25)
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
        a = np.maximum(soft, (self.torso & ~bg).astype(np.float32)) * self.below * (cv2.dilate(paint.astype(np.uint8), ell(3)) > 0)
        a *= 1 - ramp(prob, .25, .6)
        a *= ramp(self.ring, 0, 1.5)
        val = np.where((self.ring < 13 * K) & (self.ring > 0), val * 1.22 + 2, val)
        val *= 1 - .45 * np.clip(1.4 - np.abs(self.ring - 14 * K), 0, 1) - .4 * hemline
        val = val + self.tex * 1.7
        col = np.stack([val * 1.02, val, val], -1)
        out = X * (1 - a[..., None]) + np.clip(col, 0, 255) * a[..., None]
        return np.clip(out, 0, 255).astype(np.uint8)

# Armerkennung sitzt daneben, die Fingerpunkte stimmen (von Hand geprüft): z. B. „Traktor“, „Tarif“, „Block“, „Akne“
NEAR = {'18757': 130, **dict.fromkeys(['12936', '12941', '13560', '14186', '15793', '16492', '18613', '19148'], 200)}

def process(path, out, det, mask, shirt):
    frames, fps = read(path)
    mask.near = NEAR.get(os.path.basename(path)[:-4], 48)
    arm, hand = det(frames); prob = mask(frames, arm, hand)
    res = [shirt.frame(f, arm[i], prob[i]) for i, f in enumerate(frames)]
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{N}x{N}', '-r', str(fps), '-i', '-',
        '-vf', 'scale=flags=accurate_rnd+full_chroma_int',      # sonst leichter Grünstich
        '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-threads', '1', out], stdin=subprocess.PIPE)
    p.stdin.write(b''.join(r.tobytes() for r in res)); p.stdin.close()
    if p.wait(): raise RuntimeError('ffmpeg')
    cv2.imwrite(out[:-4] + '.webp', cv2.resize(res[int(len(res) * .45)], (320, 320), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 62])

if __name__ == '__main__':
    cv2.setNumThreads(1)
    models, outdir, *vids = sys.argv[1:]
    here = os.path.dirname(os.path.abspath(__file__)); T = cv2.imread(os.path.join(here, 'tshirt-ruhebild.png'))
    det, mask, shirt = Detect(models), Mask(here, T), Shirt(T)
    for v in vids:
        o = os.path.join(outdir, os.path.basename(v))
        if os.path.exists(o[:-4] + '.webp'): continue
        try: process(v, o, det, mask, shirt)
        except Exception as e: print('FEHLER', v, repr(e), flush=True)
    sys.stdout.flush(); os._exit(0)
