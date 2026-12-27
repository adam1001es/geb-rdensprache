// Lädt die Videos aller Gebärden im Katalog, verkleinert sie (540 px, ohne
// Untertitelspur) und legt sie nach videos/. Braucht ffmpeg. Danach macht
// scripts/daumenkino.py daraus die Bilderbögen für die App.
// Bereits vorhandene Dateien werden übersprungen. Aufruf: npm run videos
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const run = promisify(execFile)
const root = new URL('..', import.meta.url).pathname
const out = join(root, 'videos')
const katalog = JSON.parse(readFileSync(join(root, 'src/data/katalog.json')))
const want = katalog
mkdirSync(out, { recursive: true })
const queue = want.filter(e => !existsSync(join(out, `${e.id}.mp4`)))
const failed = []
async function worker() {
  for (let e; (e = queue.shift());) {
    const raw = join(tmpdir(), `oegs-${e.id}.mp4`), mp4 = join(out, `${e.id}.mp4`), tmp = join(out, `${e.id}.tmp.mp4`)
    try {
      const r = await fetch(e.src)
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      writeFileSync(raw, Buffer.from(await r.arrayBuffer()))
      await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-map', '0:v:0', '-map_metadata', '-1', '-vf', 'scale=540:540:flags=lanczos',
        '-c:v', 'libx264', '-crf', '27', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-threads', '1', tmp])
      const frames = (await run('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', tmp])).stdout
      if (parseInt(frames) < 10) { rmSync(tmp); throw new Error(`Video beim Anbieter kaputt (${parseInt(frames)} Bilder)`) }
      renameSync(tmp, mp4)
    } catch (err) { failed.push(`${e.word}: ${err.message}`) } finally { rmSync(raw, { force: true }) }
  }
}
await Promise.all(Array.from({ length: 5 }, worker))
const ok = want.filter(e => existsSync(join(out, `${e.id}.mp4`)))
console.log(`${ok.length} von ${want.length} Videos bereit`)
if (failed.length) { console.error(failed.join('\n')); process.exitCode = 1 }
