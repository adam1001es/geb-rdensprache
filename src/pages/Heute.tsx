import { useEffect } from 'react'
import { useProfile, moreToday } from '../store'
import { areas, signs } from '../data'
import { curriculum, streak, todayPlan } from '../engine/plan'
import { relDay, today, WD, weekday } from '../engine/dates'
import { SOLID_BOX } from '../engine/srs'
import { vorladen } from '../ui/vorladen'
import { Murmel } from '../ui/Murmel'
import { AppHinweis, Bewegung } from '../ui/Geraet'
import { WEEK } from './Start'
import { startSession } from './Lernen'

export function Heute() {
  const p = useProfile()
  const now = today()
  const plan = todayPlan(p, areas, signs, now)
  const run = streak(p, now)
  const wanted = plan.flatMap(x => x.signs).join()
  useEffect(() => vorladen(wanted ? wanted.split(',') : []), [wanted])
  const order = curriculum(p, areas)
  const left = order.filter(id => !p.cards[id]).length
  const solid = Object.values(p.cards).filter(c => c.box >= SOLID_BOX).length
  const nextDue = Math.min(...Object.values(p.cards).map(c => c.due).filter(d => d > now))
  const monday = now - ((weekday(now) + 6) % 7)
  const first = Object.keys(p.cards).length === 0
  const minutes = plan.reduce((n, x) => n + x.minutes, 0)
  const greet = p.name && p.name !== 'Ich' && p.name !== 'Kind' ? `Hallo, ${p.name}!` : 'Hallo!'
  return (
    <main className="seite">
      <section className={`held${plan.length ? '' : ' ruht'}`}>
        <div>
          <h1>{greet}</h1>
          {plan.length ? <>
            <p className="gross-text">{first ? 'Lerne jetzt deine ersten Gebärden.' : `Heute: ${plan.length === 1 ? 'eine kleine Portion' : `${plan.length} kleine Portionen`}, zusammen etwa ${minutes} Minuten.`}</p>
            <button className="knopf hell" onClick={() => startSession(plan[0].kind, plan[0].signs)}>{first ? 'Los geht’s' : 'Weiter lernen'}</button>
          </> : <>
            <p className="gross-text">{p.log[now] ? 'Für heute bist du fertig. Pausen gehören zum Lernen dazu!' : 'Heute ist frei. Ruh dich aus!'}
              {Number.isFinite(nextDue) && ` Weiter geht es ${relDay(nextDue, now)}.`}</p>
            {left > 0 && <button className="knopf hell" onClick={() => moreToday(Math.min(4, left))}>Ich mag noch mehr</button>}
          </>}
        </div>
        <Murmel mood={plan.length ? 'winkt' : 'jubelt'} size={190} />
      </section>
      <Bewegung einmal />

      {plan.length > 0 && (
        <section>
          <h2>Dein Tag in kleinen Portionen</h2>
          <p className="tipp">Du musst nicht alles auf einmal machen. Eine Portion in der Früh, eine am Abend: So bleibt am meisten hängen.</p>
          <ol className="portionen">
            {plan.map((x, n) => (
              <li key={n}>
                <button className={x.kind} onClick={() => startSession(x.kind, x.signs)}>
                  <span className="portion-bild" aria-hidden="true">{x.kind === 'neu' ? '🌱' : '🔁'}</span>
                  <span><strong>{x.kind === 'neu' ? 'Neue Gebärden' : 'Wiederholen'}</strong>
                    <span className="worte">{x.signs.slice(0, 5).map(id => signs.get(id)!.word).join(', ')}{x.signs.length > 5 && ` und ${x.signs.length - 5} mehr`}</span></span>
                  <span className="zeit">{x.minutes} Min.</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h2>Diese Woche</h2>
        <ul className="woche">
          {WEEK.map((d, n) => {
            const day = monday + n
            const state = p.log[day] ? 'gelernt' : !p.days.includes(d) ? 'frei' : day === now ? 'offen' : ''
            return <li key={d} className={`${state}${day === now ? ' heute' : ''}`}><span>{WD[d]}</span><span className="punkt">{p.log[day] ? '✓' : state === 'frei' ? '–' : ''}</span></li>
          })}
        </ul>
        <p>{run > 1 ? `${run} Lerntage in Folge. ` : ''}{solid > 0 ? `${solid} Gebärden sitzen schon fest.` : `${Object.keys(p.cards).length} von ${order.length} Gebärden kennst du schon.`}</p>
      </section>
      <AppHinweis />
    </main>
  )
}
