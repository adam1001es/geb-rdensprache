/** Murmel, das Murmeltier. Freut sich mit Gebärdenapplaus: beide Hände hoch und drehen. */
export type Mood = 'winkt' | 'jubelt' | 'denkt' | 'schaut'
export function Murmel({ mood = 'schaut', size = 160 }: { mood?: Mood; size?: number }) {
  const hand = (
    <g>
      <path className="fell-h" d="M-9 4c-3-8-2-13 1-13 2 0 2 3 3 6 0-6 0-11 3-11s3 5 3 10c1-5 2-9 5-8 3 0 2 5 1 10 2-3 4-4 6-3 2 2-1 6-5 11-4 6-14 6-17-2z" />
    </g>
  )
  return (
    <svg className={`murmel ist-${mood}`} width={size} height={size} viewBox="0 0 160 160" aria-hidden="true">
      <ellipse className="schatten" cx="80" cy="150" rx="42" ry="6" />
      <g className="koerper">
        <path className="fell" d="M44 146c-8-34 4-66 36-66s44 32 36 66c-1 5-71 5-72 0z" />
        <path className="bauch" d="M58 146c-4-24 4-44 22-44s26 20 22 44z" />
        <g className="arm links"><path className="arm-l" d="M50 108C34 104 27 92 26 78" /><g transform="translate(25 70)"><g className="hand">{hand}</g></g></g>
        <g className="arm rechts"><path className="arm-l" d="M110 108c16-4 23-16 24-30" /><g transform="translate(135 70) scale(-1 1)"><g className="hand">{hand}</g></g></g>
        <g className="kopf">
          <circle className="fell" cx="53" cy="33" r="9" /><circle className="fell" cx="107" cy="33" r="9" />
          <circle className="ohr" cx="53" cy="33" r="4.5" /><circle className="ohr" cx="107" cy="33" r="4.5" />
          <path className="fell" d="M42 58c0-24 16-37 38-37s38 13 38 37-14 38-38 38-38-14-38-38z" />
          <path className="bauch" d="M55 72c0-11 11-15 25-15s25 4 25 15-10 20-25 20-25-9-25-20z" />
          <g className="augen"><circle cx="63" cy="53" r="5" /><circle cx="97" cy="53" r="5" /><circle className="glanz" cx="65" cy="51" r="1.6" /><circle className="glanz" cx="99" cy="51" r="1.6" /></g>
          <path className="nase" d="M73 62h14c2 0 2 3 0 5l-5 5c-1 1-3 1-4 0l-5-5c-2-2-2-5 0-5z" />
          <path className="mund" d="M70 77c4 5 16 5 20 0" />
          <path className="zahn" d="M76 80h8v5c0 1-1 2-2 2h-4c-1 0-2-1-2-2z" />
        </g>
      </g>
    </svg>
  )
}
