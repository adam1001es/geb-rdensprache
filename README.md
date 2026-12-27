# Handzeichen – Österreichische Gebärdensprache lernen

Web-App (am Handy installierbar, offline nutzbar) für ÖGS. Für Kinder und Erwachsene, mit Schwerpunkten wie Medizin, Technik, Notfall, Schule, Amt oder Arbeit.

## Starten

```bash
npm install
npm run dev      # zum Ausprobieren
npm test         # Tests
npm run build    # fertige Seite in dist/
```

**Online stellen:** auf GitHub unter *Settings → Pages → Source* „GitHub Actions“ wählen. Danach geht jede Änderung auf `main` automatisch online.

## So wird gelernt

1. **Kleine Portionen:** höchstens 4–5 neue Gebärden auf einmal.
2. **Leicht anfangen, langsam steigern:** anschauen → 3-mal nachmachen → „Stimmt das?“ → 2 Antworten → mehr Antworten → Paare finden → aus dem Kopf.
3. **Gestreut wiederholen:** nach 1, 3, 7, 16, 35, 80 und 180 Tagen. Bei einem Fehler am nächsten Lerntag wieder.
4. **Kein Berg:** Wiederholungen weichen vollen Tagen aus und landen nur auf Lerntagen. Staut sich viel an, kommt vorerst nichts Neues dazu.

## Inhalte ändern

| Datei | Inhalt |
|---|---|
| `src/data/lehrplan.txt` | Bereiche, Einheiten und Wörter – einfache Textdatei |
| `src/data/aehnlich.txt` | Gebärden, die sich zu ähnlich sehen, um sie gegeneinander abzufragen |
| `src/data/fehlt.txt` | häufige Wörter ohne Video, die App verlinkt dafür andere Wörterbücher |
| `src/data/eigene.json` | eigene Aufnahmen (siehe unten) |
| `src/data/katalog.json` | alle Gebärden des Anbieters, erneuern mit `npm run gebaerden` |

Nach dem Erneuern des Katalogs `npm run videos` ausführen (braucht ffmpeg), dann `python scripts/daumenkino.py`, dann `npm test`. Die Videos liegen in `videos/` und werden nicht veröffentlicht: Die App zeigt daraus gemachte Bilderbögen (`public/gebaerden/*-film.webp`), weil sich Bilder auf jedem Handy und in jedem Browser gleich bewegen. Neue Videos zeigen die Figur zuerst im Original-Outfit; `scripts/tshirt.py` zieht ihr das T-Shirt an (Anleitung oben in der Datei, als Eingabe die Original-Videos in 1080 px verwenden).

**Eigene Aufnahme ergänzen**, z. B. für ein fehlendes Wort: Video nach `videos/eigen-danke.mp4` legen, `python scripts/daumenkino.py` ausführen (macht Bilderbogen und Vorschaubild) und in `eigene.json` eintragen:

```json
[{ "id": "eigen-danke", "word": "danke", "src": "", "page": "" }]
```

Danach das Wort in `lehrplan.txt` verwenden. Aufnahmen am besten von gehörlosen Muttersprachler:innen.

## Was noch fehlt

Im offenen Katalog fehlen (Stand Dezember 2026) über 200 sehr häufige Wörter, zum Beispiel *danke, ja, hallo, tschüss, gut, du, Arzt, Brot, Kaffee, sieben, elf, gelb, schwarz, Mittwoch, Samstag, Winter*. Auch das Fingeralphabet ist nicht enthalten. Nichts davon wurde nachgebaut, damit niemand falsche Gebärden lernt.

## Quellen und Rechte

Gebärdenvideos: [equalizent ST GmbH / HandsUp](https://handsup-web.eu) über [Kulturpool](https://kulturpool.at/institutionen/equalizent-wien), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de). Geändert: verkleinert, Kleidung der Figur digital in ein T-Shirt geändert. Der Lernstand bleibt im Browser, es gibt kein Konto und kein Tracking. Die Kamera dient nur als Spiegel.
