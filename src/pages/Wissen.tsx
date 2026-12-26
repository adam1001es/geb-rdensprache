import type { ReactNode } from 'react'
import { ANDERE } from './Lexikon'

const Karte = ({ id, emoji, title, children }: { id: string; emoji: string; title: string; children: ReactNode }) => (
  <details className="wissen" name="wissen" id={id}><summary><span aria-hidden="true">{emoji}</span>{title}</summary><div>{children}</div></details>
)

export function Wissen() {
  return (
    <main className="seite">
      <h1>Gut zu wissen</h1>
      <Karte id="oegs" emoji="🇦🇹" title="Was ist ÖGS?">
        <p>ÖGS heißt <strong>Österreichische Gebärdensprache</strong>. Sie ist eine eigene Sprache mit eigener Grammatik. Sie ist kein Deutsch mit Händen.</p>
        <p>Gebärdensprache ist nicht auf der ganzen Welt gleich. Schon in Deutschland gebärdet man anders.</p>
        <p>Auch in Österreich gibt es Dialekte. Eine Gebärde kann in Tirol anders aussehen als in Wien. Beides ist richtig.</p>
        <p>Seit 2005 steht die ÖGS als eigenständige Sprache in der Bundesverfassung (Artikel 8, Absatz 3).</p>
      </Karte>
      <Karte id="bausteine" emoji="🧱" title="Die 5 Bausteine einer Gebärde">
        <p>Jede Gebärde besteht aus fünf Teilen. Schau beim Üben auf jeden einzeln:</p>
        <ul className="bausteine">
          <li><span aria-hidden="true">✊</span><strong>Handform</strong> Faust, flache Hand, ein Finger?</li>
          <li><span aria-hidden="true">🔄</span><strong>Richtung</strong> Wohin zeigt die Handfläche?</li>
          <li><span aria-hidden="true">📍</span><strong>Ort</strong> Am Kopf, an der Brust, in der Luft?</li>
          <li><span aria-hidden="true">〰️</span><strong>Bewegung</strong> Gerade, im Kreis, einmal, zweimal?</li>
          <li><span aria-hidden="true">😮</span><strong>Gesicht und Mund</strong> Was macht die Mimik?</li>
        </ul>
        <p>Ändert sich nur ein Baustein, kann es schon ein anderes Wort sein.</p>
      </Karte>
      <Karte id="gesicht" emoji="😮" title="Warum das Gesicht so wichtig ist">
        <p>Das Gesicht ist in der Gebärdensprache Teil der Grammatik. Ohne Mimik klingt es wie ein Satz ohne Betonung.</p>
        <p>Bei Fragen ändern sich Gesicht und Kopfhaltung. Schau bei „was“, „wer“ und „wann“ genau hin.</p>
        <p>Übertreibe am Anfang ruhig. Das wirkt nicht komisch, sondern klar.</p>
      </Karte>
      <Karte id="satz" emoji="🧩" title="So baut man einen Satz">
        <p>Der Satzbau ist anders als im Deutschen. Zwei einfache Merkhilfen:</p>
        <ul><li>Die <strong>Zeit</strong> kommt meist zuerst: HEUTE, GESTERN.</li><li>Das <strong>Zeitwort</strong> steht oft am Ende.</li></ul>
        <p className="beispiel">Deutsch: „Ich trinke heute Tee.“<br />Reihenfolge der Gebärden: HEUTE – ICH – TEE – TRINKEN</p>
        <p>Diese App bringt dir Wörter bei. Ganze Sätze lernst du am besten mit gehörlosen Menschen.</p>
      </Karte>
      <Karte id="umgang" emoji="🤝" title="So klappt das Gespräch">
        <ul>
          <li>Schau die Person an. Blickkontakt heißt: Ich höre dir zu.</li>
          <li>Wink kurz oder tippe leicht auf die Schulter, um Aufmerksamkeit zu bekommen.</li>
          <li>Stell dich so hin, dass Licht auf dein Gesicht fällt.</li>
          <li>Sag „gehörlos“ oder „taub“. Das alte Wort „taubstumm“ ist verletzend.</li>
          <li>Ist jemand zum Dolmetschen da? Sprich trotzdem direkt mit der gehörlosen Person.</li>
          <li>Nicht verstanden? Frag nach. Oder schreib es auf.</li>
        </ul>
      </Karte>
      <Karte id="notruf" emoji="🚨" title="Notruf ohne Telefonieren">
        <ul>
          <li><strong>DEC112-App</strong>: Notruf als Text-Chat an Polizei, Feuerwehr und Rettung. Installiere sie, bevor du sie brauchst.</li>
          <li><strong>SMS oder Fax an 0800 133 133</strong>: Gehörlosen-Notruf der Polizei.</li>
          <li><strong>E-Mail</strong>: gehoerlosennotruf@polizei.gv.at</li>
        </ul>
        <p>Schreib immer: Wo bist du? Was ist passiert? Wer braucht Hilfe?</p>
        <p>Aktuelle Angaben: <a href="https://www.oesterreich.gv.at/themen/notfaelle_unfaelle_und_kriminalitaet/notrufnummern" target="_blank" rel="noreferrer">oesterreich.gv.at</a></p>
      </Karte>
      <Karte id="merken" emoji="🧠" title="So merkst du dir Gebärden leichter">
        <ul>
          <li><strong>Mach mit.</strong> Nur zuschauen reicht nicht. Deine Hände müssen es tun.</li>
          <li><strong>Such ein Bild.</strong> Woran erinnert dich die Bewegung?</li>
          <li><strong>Lieber oft als lang.</strong> Fünf Minuten am Tag schlagen eine Stunde am Sonntag.</li>
          <li><strong>Vergessen gehört dazu.</strong> Genau dafür kommen Gebärden nach 1, 3, 7, 16, 35, 80 und 180 Tagen wieder.</li>
          <li><strong>Nutz den Alltag.</strong> Gebärde beim Kochen, was du gerade in der Hand hast.</li>
        </ul>
      </Karte>
      <Karte id="weiter" emoji="🎓" title="Weiterlernen mit echten Menschen">
        <p>Eine App ersetzt keinen Kurs. Kurse mit gehörlosen Lehrenden gibt es bei den Gehörlosenverbänden der Bundesländer und an vielen Volkshochschulen.</p>
        <ul className="links">
          <li><a href="https://www.oeglb.at" target="_blank" rel="noreferrer">Österreichischer Gehörlosenbund</a></li>
          {ANDERE.map(a => <li key={a.url}><a href={a.url} target="_blank" rel="noreferrer">{a.name}</a> (Wörterbuch)</li>)}
        </ul>
      </Karte>
    </main>
  )
}
