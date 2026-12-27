"""Macht aus videos/<id>.mp4 ein Daumenkino: alle Einzelbilder nebeneinander in einem Bild
(public/gebaerden/<id>-film.webp). So bewegt sich die Gebärde in jedem Browser und auf jedem
Handy – ohne Video-Player, Autoplay-Sperre oder Stromsparmodus. Fehlt das Vorschaubild
<id>.webp, entsteht es mit. src/data/filme.json merkt sich je Gebärde:
[Bilder, Spalten, x, y, Breite, Höhe, Bilder je Sekunde] (Ausschnitt in einem 432er-Quadrat).

Braucht: pip install opencv-python-headless numpy. Vorhandene Dateien werden übersprungen.
Aufruf: python scripts/daumenkino.py [id …]
"""
import glob, json, math, os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT, LISTE = ROOT + '/public/gebaerden/', ROOT + '/src/data/filme.json'
G, MAX = 432, 4096          # Kantenlänge eines Bildes; größer als 4096 schaffen manche Handys nicht

def film(path):
    cv2.setNumThreads(1)
    id = os.path.basename(path)[:-4]
    c = cv2.VideoCapture(path); fps = c.get(cv2.CAP_PROP_FPS); F = []
    while True:
        ok, x = c.read()
        if not ok: break
        s = min(x.shape[:2]); t, l = (x.shape[0] - s) // 2, (x.shape[1] - s) // 2
        F.append(cv2.resize(x[t:t + s, l:l + s], (G, G), interpolation=cv2.INTER_AREA))
    if len(F) < 10: raise ValueError(f'{id}: nur {len(F)} Bilder')
    # Nur der Ausschnitt, in dem sich etwas vom grauen Hintergrund abhebt, plus Rand
    m = np.zeros((G, G), bool)
    for x in F: m |= (np.abs(x.astype(np.int16) - 192).max(2) > 12)
    ys, xs = np.where(m); x0, y0 = max(xs.min() - 4, 0), max(ys.min() - 4, 0)
    w, h = min(xs.max() + 5, G) - x0, min(ys.max() + 5, G) - y0
    n = len(F); cols = min(max(1, round(math.sqrt(n * h / w))), MAX // w)
    while -(-n // cols) * h > MAX: cols += 1
    if cols * w > MAX: raise ValueError(f'{id}: zu lang für ein Daumenkino ({n} Bilder)')
    M = np.full((-(-n // cols) * h, cols * w, 3), 192, np.uint8)
    for j, x in enumerate(F): r, s = j // cols * h, j % cols * w; M[r:r + h, s:s + w] = x[y0:y0 + h, x0:x0 + w]
    tmp = OUT + id + '.tmp.webp'
    cv2.imwrite(tmp, M, [cv2.IMWRITE_WEBP_QUALITY, 52]); os.replace(tmp, OUT + id + '-film.webp')
    if not os.path.exists(OUT + id + '.webp'):
        cv2.imwrite(OUT + id + '.webp', cv2.resize(F[int(n * .45)], (320, 320), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 62])
    return id, [int(v) for v in (n, cols, x0, y0, w, h, round(fps))]

if __name__ == '__main__':
    alt = json.load(open(LISTE)) if os.path.exists(LISTE) else {}
    ids = sys.argv[1:] or [os.path.basename(p)[:-4] for p in sorted(glob.glob(ROOT + '/videos/*.mp4'))]
    todo = [f'{ROOT}/videos/{i}.mp4' for i in ids if sys.argv[1:] or i not in alt or not os.path.exists(OUT + i + '-film.webp')]
    schlecht = 0
    with ProcessPoolExecutor(os.cpu_count()) as ex:
        for f in [ex.submit(film, p) for p in todo]:
            try: i, d = f.result(); alt[i] = d
            except Exception as e: schlecht += 1; print('FEHLER', e)
    with open(LISTE, 'w') as f: f.write('{\n' + ',\n'.join(f'{json.dumps(k)}:{json.dumps(alt[k], separators=(",", ":"))}' for k in sorted(alt)) + '\n}\n')
    print(len(alt), 'Daumenkinos bereit'); sys.exit(schlecht > 0)
