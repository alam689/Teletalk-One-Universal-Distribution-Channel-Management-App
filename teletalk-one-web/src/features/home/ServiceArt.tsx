import { memo, type ReactNode } from 'react'

/**
 * Realistic service artwork.
 *
 * Every service gets its own physical object — a SIM, a delivery truck, a
 * rubber stamp — drawn as a lit solid rather than a line glyph. Three rules
 * keep 62 of them looking like one set:
 *   - one light, from the upper left: faces run light → dark, edges are darkest
 *   - one orientation: flat objects all lean through the same `Tilt` matrix
 *   - one material palette, `MATERIALS`, which is never themed. A gold coin is
 *     gold in the dark too; only the stage behind it changes.
 *
 * Inline SVG on purpose: no image requests on a 2G counter phone.
 * The gradients live once per page in <ServiceArtDefs />, not once per icon.
 */

/** [lit, body, shade, edge] */
const MATERIALS = {
  green: ['#86daac', '#369e6a', '#23704e', '#1c4d38'],
  gold: ['#f8eec5', '#e2bc64', '#b1863a', '#846029'],
  white: ['#fbfbfb', '#f1f4f5', '#d6dbe0', '#aab3bb'],
  silver: ['#f8f9fb', '#bfc7ce', '#86909a', '#646d77'],
  navy: ['#677791', '#364358', '#212a39', '#191f2a'],
  blue: ['#a1c9ed', '#4985c9', '#2d5894', '#22406c'],
  red: ['#edada4', '#c95954', '#953236', '#6b2528'],
  kraft: ['#edd7b6', '#cba679', '#a07a50', '#7a5a39'],
  purple: ['#c2b6ed', '#7e68c6', '#52418e', '#3b2f69'],
  teal: ['#9fe0db', '#409f9c', '#286d6d', '#1f4d4d'],
  leather: ['#be9171', '#865b41', '#5b3c2b', '#402b1f'],
  screen: ['#36785e', '#224e3f', '#19302a', '#14221c'],
} as const

type Material = keyof typeof MATERIALS

const grad = (m: Material) => `url(#sa-${m})`

export function ServiceArtDefs() {
  return (
    // Not display:none — some engines drop gradients inside an undisplayed SVG.
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        {(Object.keys(MATERIALS) as Material[]).map((m) => (
          <linearGradient key={m} id={`sa-${m}`} x1="0" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor={MATERIALS[m][0]} />
            <stop offset="0.45" stopColor={MATERIALS[m][1]} />
            <stop offset="1" stopColor={MATERIALS[m][2]} />
          </linearGradient>
        ))}
        <radialGradient id="sa-shadow">
          <stop offset="0" stopColor="#04120c" stopOpacity="0.42" />
          <stop offset="0.6" stopColor="#04120c" stopOpacity="0.16" />
          <stop offset="1" stopColor="#04120c" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  )
}

/* ------------------------------ primitives ------------------------------ */

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`

const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`

/** An extruded solid: edge copies behind, lit face, rim light. */
function Solid({ d, m, t = 2.4 }: { d: string; m: Material; t?: number }) {
  const edge = MATERIALS[m][3]
  // White needs a drawn edge: a white rim light vanishes on a pale stage.
  const rim = m === 'white' ? { stroke: '#8496a6', strokeOpacity: 0.75 } : { stroke: '#fff', strokeOpacity: 0.45 }
  return (
    <>
      <path d={d} fill={edge} transform={`translate(${t} ${t})`} />
      <path d={d} fill={edge} transform={`translate(${t / 2} ${t / 2})`} />
      <path d={d} fill={grad(m)} {...rim} strokeWidth="0.6" />
    </>
  )
}

function Flat({ d, m }: { d: string; m: Material }) {
  return <path d={d} fill={grad(m)} />
}

function Line({ d, c, w = 2, o = 1 }: { d: string; c: string; w?: number; o?: number }) {
  return (
    <path d={d} fill="none" stroke={c} strokeWidth={w} opacity={o} strokeLinecap="round" strokeLinejoin="round" />
  )
}

/** The house angle. Centre of the 64-box stays put. */
function Tilt({ children }: { children: ReactNode }) {
  return <g transform="matrix(0.95 -0.17 0.08 0.97 -0.96 6.4)">{children}</g>
}

function At({ x = 0, y = 0, s = 1, children }: { x?: number; y?: number; s?: number; children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>
}

/** Isometric block. (x, y) is the far corner of the top face. */
function Block({ x, y, a, h, m }: { x: number; y: number; a: number; h: number; m: Material }) {
  const b = a / 2
  const [lit, , shade] = MATERIALS[m]
  return (
    <>
      <path d={`M${x - a} ${y + b}L${x} ${y + a}v${h}L${x - a} ${y + b + h}z`} fill={grad(m)} />
      <path d={`M${x + a} ${y + b}L${x} ${y + a}v${h}L${x + a} ${y + b + h}z`} fill={shade} />
      <path d={`M${x} ${y}l${a} ${b}l-${a} ${b}l-${a}-${b}z`} fill={lit} />
      <path d={`M${x - a} ${y + b}l${a} ${b}l${a}-${b}M${x} ${y + a}v${h}`} fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.6" />
    </>
  )
}

/** A taped carton. */
function Carton({ x, y, a, h }: { x: number; y: number; a: number; h: number }) {
  const w = a * 0.2
  const mx = x - a / 2
  const my = y + a * 0.25
  return (
    <>
      <Block x={x} y={y} a={a} h={h} m="kraft" />
      <path
        d={`M${mx - w} ${my + w / 2}l${2 * w}-${w}l${a} ${a / 2}l-${2 * w} ${w}z`}
        fill="#fff6e2"
        opacity="0.75"
      />
      <path d={`M${x - a * 0.85} ${y + a * 0.62 + h * 0.5}l${a * 0.4} ${a * 0.2}v${h * 0.26}l-${a * 0.4}-${a * 0.2}z`} fill="#fff" opacity="0.85" />
    </>
  )
}

type BadgeKind = 'check' | 'plus' | 'right' | 'back' | 'up' | 'swap' | 'clock' | 'star' | 'alert' | 'power'

const BADGE: Record<BadgeKind, string> = {
  check: 'M45.6 50.3l3 3.1 5.6-6.4',
  plus: 'M50 45.4v9.2M45.4 50h9.2',
  right: 'M45.4 50h9M51 46.4l3.6 3.6-3.6 3.6',
  back: 'M46 48.4h5.6a3 3 0 0 1 0 6h-3M48.6 45.4l-3 3 3 3',
  up: 'M50 54.6v-9M46.4 49l3.6-3.6 3.6 3.6',
  swap: 'M45.6 48h8.4l-2.4-2.4M54.4 52h-8.4l2.4 2.4',
  clock: 'M50 45.4v4.9l3.2 2',
  star: '',
  alert: 'M50 45.2v5.6M50 54.3v.1',
  power: 'M47 46.8a4.7 4.7 0 1 0 6 0M50 44.8v4.6',
}

function Badge({ k, m = 'green' }: { k: BadgeKind; m?: Material }) {
  return (
    <>
      <Solid d={disc(50, 50, 9.4)} m="white" t={1.2} />
      <Flat d={disc(50, 50, 7.9)} m={m} />
      {k === 'star' ? (
        <path d="M50 44.6l1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z" fill="#fff" />
      ) : (
        <Line d={BADGE[k]} c="#fff" w={2.1} />
      )}
    </>
  )
}

/* -------------------------------- objects ------------------------------- */

function Sim({ m = 'green' }: { m?: Material }) {
  return (
    <Tilt>
      <Solid d="M18 7h18l12 12v33a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4z" m={m} />
      <path d="M14 34V11a4 4 0 0 1 4-4h18l4 4z" fill="#fff" opacity="0.16" />
      <Line d="M19.5 20.5v-2M23.5 20.5v-5M27.5 20.5v-8" c="#fff" w={2.2} />
      <Solid d={rr(20, 28, 22, 20, 4)} m="gold" t={0.8} />
      <Line d="M20 35h7v6h-7M42 35h-7v6h7M27 35v-7M35 35v-7M27 41v7M35 41v7" c="#8a5709" w={1} o={0.8} />
    </Tilt>
  )
}

function Phone({ children }: { children?: ReactNode }) {
  return (
    <Tilt>
      <Solid d={rr(17, 4, 29, 54, 6)} m="navy" t={2.8} />
      <Flat d={rr(19.2, 6.4, 24.6, 49.2, 4.2)} m="screen" />
      <path d={rr(27, 8, 9, 2.4, 1.2)} fill="#04100c" />
      {children}
      <path d="M23 6.4h12L19.2 41V10.6a4.2 4.2 0 0 1 3.8-4.2z" fill="#fff" opacity="0.13" />
    </Tilt>
  )
}

function Coin({ x = 32, y = 32, r = 18 }: { x?: number; y?: number; r?: number }) {
  return (
    <>
      <Solid d={disc(x, y, r)} m="gold" t={r * 0.14} />
      <circle cx={x} cy={y} r={r * 0.78} fill="none" stroke="#9a640c" strokeWidth={r * 0.07} opacity="0.65" />
      <text x={x} y={y + r * 0.4} textAnchor="middle" fontSize={r * 1.12} fontWeight="700" fill="#84530a">
        ৳
      </text>
      <path d={`M${x - r * 0.62} ${y - r * 0.3}a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.52}-${r * 0.42}`} fill="none" stroke="#fff" strokeWidth={r * 0.12} strokeLinecap="round" opacity="0.85" />
    </>
  )
}

function CoinStack({ x, y, n, r = 10 }: { x: number; y: number; n: number; r?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${x} ${y - i * 4.4})`}>
          <path d={`M-${r} 0v3.8a${r} ${r * 0.42} 0 0 0 ${2 * r} 0V0z`} fill={grad('gold')} />
          <path d={`M-${r} 3.8a${r} ${r * 0.42} 0 0 0 ${2 * r} 0`} fill="none" stroke="#8a5709" strokeWidth="0.7" />
          <ellipse rx={r} ry={r * 0.42} fill="#ffe9a0" stroke="#c98d1f" strokeWidth="0.7" />
          <ellipse rx={r * 0.66} ry={r * 0.26} fill="#f0bb3e" />
        </g>
      ))}
    </>
  )
}

function Paper({ m = 'green', children }: { m?: Material; children?: ReactNode }) {
  return (
    <Tilt>
      <Solid d="M17 6h21l10 10v38a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" m="white" />
      <path d="M38 6l10 10H41a3 3 0 0 1-3-3z" fill="#b9c5cf" />
      <Flat d={rr(18.5, 11, 14, 5, 1.6)} m={m} />
      {children ?? <Line d="M19.5 24h23M19.5 30.5h23M19.5 37h16M19.5 43.5h19" c="#9aa9b6" w={2.3} />}
    </Tilt>
  )
}

function Clipboard() {
  return (
    <Tilt>
      <Solid d={rr(12, 9, 38, 48, 5)} m="leather" />
      <Flat d={rr(15.5, 14, 31, 39.5, 2)} m="white" />
      <Solid d="M23 11a2 2 0 0 1 2-2h2a4 4 0 0 1 8 0h2a2 2 0 0 1 2 2v5H23z" m="silver" t={1} />
      <Line d="M20 24.4l1.8 1.8 3-3.4M20 33.4l1.8 1.8 3-3.4M20 42.4l1.8 1.8 3-3.4" c="#0f9a55" w={2} />
      <Line d="M29.5 24.6h12M29.5 33.6h12M29.5 42.6h8" c="#9aa9b6" w={2.2} />
    </Tilt>
  )
}

function IdCard() {
  return (
    <Tilt>
      <Solid d={rr(5, 14, 52, 36, 5)} m="white" />
      <path d="M5 23v-4a5 5 0 0 1 5-5h42a5 5 0 0 1 5 5v4z" fill={grad('green')} />
      <Flat d={rr(10, 27, 15, 18, 2.5)} m="blue" />
      <circle cx="17.5" cy="33.5" r="3.6" fill="#fff" />
      <path d="M11.5 45c0-4.5 2.6-6.6 6-6.6s6 2.1 6 6.6z" fill="#fff" />
      <Line d="M30 30h21M30 36h21M30 42h12" c="#9aa9b6" w={2.2} />
    </Tilt>
  )
}

function Bust({ m = 'blue' }: { m?: Material }) {
  return (
    <>
      <Solid d="M12 55c0-13 8.6-19 20-19s20 6 20 19a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3z" m={m} t={1.8} />
      <path d="M26 36.6l6 8 6-8a28 28 0 0 0-12 0z" fill="#fff" opacity="0.9" />
      <circle cx="33" cy="22" r="12" fill="#a5663a" />
      <circle cx="32" cy="21" r="12" fill="#e5ac7d" />
      <path d="M20 21a12 12 0 0 1 24-1c-5 .6-9-1.4-12-5-2 3.6-6.6 6-12 6z" fill="#2a1c15" />
      <path d="M25 11.6a11 11 0 0 1 7-2" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.6" strokeLinecap="round" />
    </>
  )
}

const BOLT = 'M36 6L15 35h13l-4 23 23-31H33z'

function Bank() {
  return (
    <>
      <Solid d="M6 50h50v7H6z" m="silver" t={2} />
      <path d="M11 27h40v23H11z" fill="#8d9bab" />
      {[12, 22.5, 33, 43.5].map((x) => (
        <Flat key={x} d={rr(x, 27, 6.5, 23, 1)} m="white" />
      ))}
      <Solid d="M31 6L57 21v6H5v-6z" m="green" t={2} />
      <circle cx="31" cy="18.6" r="4.6" fill={grad('gold')} />
    </>
  )
}

function Warehouse() {
  return (
    <>
      <path d="M46 17l13 9v27l-13 5z" fill="#0c6d6d" />
      <path d="M5 26L25 9l21 17v32H5z" fill={grad('white')} />
      <path d="M25 5l24 20-3.4 3.4L25 11 5.4 28.4 2 25z" fill={grad('teal')} />
      <path d="M25 5l13 2 24 18-3 2.6L46 27z" fill="#0a5a5a" />
      <path d="M12 32h27v26H12z" fill="#273a57" />
      <Line d="M12 36h27M12 40h27" c="#5b7296" w={1.6} />
      <Carton x={20} y={42} a={7.4} h={7} />
      <Carton x={32} y={43} a={6.6} h={6.6} />
    </>
  )
}

function Shop() {
  return (
    <>
      <Solid d={rr(9, 24, 44, 33, 2)} m="white" />
      <Flat d={rr(13, 34, 20, 15, 1.5)} m="blue" />
      <path d="M15 47l10-12h5L20 47z" fill="#fff" opacity="0.4" />
      <Flat d={rr(37, 34, 12, 23, 1.5)} m="leather" />
      <circle cx="46" cy="46" r="1.2" fill="#ffe9a0" />
      <path d="M11 9h42l6 17H5z" fill="#04492b" transform="translate(1 2)" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const top = 11 + i * 7
        const low = 5 + i * 9
        return (
          <path
            key={i}
            d={`M${top} 8h7L${low + 9} 25a4.5 4.5 0 0 1-9 0z`}
            fill={grad(i % 2 ? 'white' : 'green')}
          />
        )
      })}
    </>
  )
}

function Truck() {
  return (
    <>
      <path d="M4 17L9 13h31v5z" fill="#fff" />
      <Solid d={rr(4, 17, 35, 30, 2.5)} m="green" t={1.6} />
      <path d="M4 34L30 17H19L4 27z" fill="#fff" opacity="0.18" />
      <Line d="M12 36v-3M17 36v-7M22 36V25" c="#fff" w={2.8} />
      <Solid d="M41 25h9a4 4 0 0 1 3.4 1.9L59 36v11H41z" m="white" t={1.4} />
      <path d="M45 28.5h5.2l4.4 7.5H45z" fill={grad('navy')} />
      <path d="M57 40h2.4v3.4H57z" fill="#f0bb3e" />
      {[15, 49].map((x) => (
        <g key={x}>
          <circle cx={x} cy="49" r="7" fill="#101a28" />
          <circle cx={x} cy="49" r="3.6" fill={grad('silver')} />
        </g>
      ))}
    </>
  )
}

const PIN = 'M32 56C24 45 15 36 15 23a17 17 0 0 1 34 0c0 13-9 22-17 33z'

function Pin({ m = 'red' }: { m?: Material }) {
  return (
    <>
      <Solid d={PIN} m={m} t={1.8} />
      <circle cx="32" cy="23" r="7.6" fill="#fff" />
      <path d="M20.5 21a12 12 0 0 1 7-9" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
    </>
  )
}

function FoldedMap() {
  return (
    <>
      <path d="M4 20l19-8v39L4 58z" fill="#cfeedd" />
      <path d="M23 12l18 8v38l-18-7z" fill="#9fd9b8" />
      <path d="M41 20l19-8v39l-19 7z" fill="#d9f2e4" />
      <path d="M4 40c7-6 12 2 19-4v15L4 58z" fill="#8cc8ff" />
      <path d="M41 20l19-8v14c-6 0-11 7-19 5z" fill="#ffe2a1" />
      <path d="M4 20l19-8 18 8 19-8M23 12v39M41 20v38" fill="none" stroke="#fff" strokeWidth="1" />
      <path d="M4 58l19-7 18 7 19-7" fill="none" stroke="#5d8f75" strokeWidth="1.4" />
    </>
  )
}

function Megaphone() {
  return (
    <g transform="rotate(-14 32 32)">
      <Solid d="M17 40h9l4 16a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-1.6z" m="navy" t={1.4} />
      <Solid d="M9 24h13v18H9a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5z" m="white" t={1.6} />
      <Solid d="M22 24L48 10v46L22 42z" m="red" t={1.6} />
      <ellipse cx="48" cy="33" rx="6.4" ry="23" fill="#751116" />
      <ellipse cx="49" cy="33" rx="4.4" ry="18.5" fill="#a81d22" />
      <ellipse cx="50" cy="33" rx="2.6" ry="6" fill={grad('gold')} />
      <path d="M25 26.4l19-10" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
    </g>
  )
}

function Bubble({ children }: { children?: ReactNode }) {
  return (
    <Tilt>
      <Solid d="M12 10h40a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H30L18 55V44h-6a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6z" m="blue" />
      <path d="M6 32V16a6 6 0 0 1 6-6h34z" fill="#fff" opacity="0.16" />
      {children}
    </Tilt>
  )
}

function Bars() {
  return (
    <>
      <Block x={13} y={34} a={9} h={13} m="blue" />
      <Block x={31} y={21} a={9} h={28} m="gold" />
      <Block x={49} y={6} a={9} h={44} m="green" />
    </>
  )
}

/* -------------------------------- services ------------------------------ */

const ART: Record<string, ReactNode> = {
  // SIM & customer
  simActivate: <><Sim /><Badge k="power" m="gold" /></>,
  simReplace: (
    <>
      <At x={-3} y={1} s={0.8}><Sim m="silver" /></At>
      <At x={14} y={5} s={0.86}><Sim /></At>
      <Badge k="swap" m="blue" />
    </>
  ),
  choiceNumber: (
    <>
      <Phone>
        {[0, 1, 2, 3].flatMap((r) =>
          [0, 1, 2].map((c) => (
            <circle key={`${r}${c}`} cx={24.5 + c * 7} cy={24 + r * 8} r="2.7" fill={r === 1 && c === 1 ? '#ffd34d' : '#e6fff2'} />
          )),
        )}
        <path d={rr(22, 13.4, 19, 5, 1.5)} fill="#fff" opacity="0.3" />
      </Phone>
      <Badge k="star" m="gold" />
    </>
  ),
  ownership: <><IdCard /><Badge k="swap" m="purple" /></>,
  planMigration: (
    <>
      <Phone>
        <Line d="M25 46v-6M31.5 46V34M38 46V25" c="#7df0b4" w={4.4} />
      </Phone>
      <Badge k="up" m="purple" />
    </>
  ),
  customerSearch: (
    <>
      <At x={-1} y={-4} s={0.94}><IdCard /></At>
      <path d="M48 48l9 9" stroke="#3b1d0d" strokeWidth="7.5" strokeLinecap="round" />
      <path d="M48 47.5l8.5 8.5" stroke="#c98a5c" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="40" cy="39" r="11" fill="#dff1ff" fillOpacity="0.72" stroke="#5a6775" strokeWidth="4.4" />
      <circle cx="39.6" cy="38.6" r="11" fill="none" stroke="#e8eef4" strokeWidth="1.6" />
      <Line d="M33.5 37a7 7 0 0 1 5-5" c="#fff" w={2.4} />
    </>
  ),
  customer360: (
    <>
      <path d="M6 41a26 9 0 0 1 52 0" fill="none" stroke="#bd7f14" strokeWidth="3" />
      <At x={4.5} y={2} s={0.86}><Bust /></At>
      <path d="M6 41a26 9 0 0 0 52 0" fill="none" stroke="#f0bb3e" strokeWidth="3.6" />
      <path d="M8 44a26 9 0 0 0 26 6" fill="none" stroke="#fff1b8" strokeWidth="1.2" />
      <circle cx="51" cy="47" r="4" fill={grad('green')} stroke="#fff" strokeWidth="1" />
    </>
  ),

  // MNP
  mnpPortIn: (
    <>
      <At x={-9}><Phone /></At>
      <Solid d="M22 33l15-13v8h21v10H37v8z" m="green" t={2} />
    </>
  ),
  mnpPortOut: (
    <>
      <At x={-9}><Phone /></At>
      <Solid d="M59 33L44 20v8H23v10h21v8z" m="red" t={2} />
    </>
  ),
  mnpStatus: <><Sim m="blue" /><Badge k="clock" m="navy" /></>,

  // Recharge & sales
  recharge: (
    <>
      <At x={-8}><Phone /></At>
      <At x={18} y={9} s={0.78}><Solid d={BOLT} m="gold" t={3} /></At>
    </>
  ),
  flexiload: (
    <>
      <At x={-8}><Phone><Line d="M24 40h15M24 46h9" c="#7df0b4" w={2.6} /></Phone></At>
      <Coin x={43} y={39} r={15} />
    </>
  ),
  powerload: (
    <>
      <Solid d={rr(24, 4, 16, 8, 2)} m="silver" t={1.6} />
      <Solid d={rr(15, 9, 34, 49, 7)} m="green" t={2.6} />
      <path d={rr(19, 13, 6, 41, 3)} fill="#fff" opacity="0.35" />
      <At x={13} y={14} s={0.62}><Solid d={BOLT} m="gold" t={2} /></At>
    </>
  ),
  scratchCard: (
    <>
      <Tilt>
        <Solid d={rr(4, 12, 54, 37, 5)} m="purple" />
        <path d="M4 32V17a5 5 0 0 1 5-5h34z" fill="#fff" opacity="0.16" />
        <Line d="M10 19h18" c="#fff" w={3} />
        <Flat d={rr(9, 29, 44, 13, 2.5)} m="silver" />
        <path d="M9.5 38l6-8h21l-4 4 5 1-6 6.5H12a2.5 2.5 0 0 1-2.5-3.5z" fill="#fffdf4" />
        <Line d="M14 36.5h3M20 36.5h3M26 36.5h3" c="#273a57" w={2.4} />
      </Tilt>
      <Coin x={47} y={45} r={10.5} />
    </>
  ),
  tbps: (
    <>
      <Solid d="M20 3h23v20H20z" m="white" t={1.2} />
      <Line d="M24 8h15M24 12.5h10" c="#9aa9b6" w={1.8} />
      <Tilt>
        <Solid d="M17 17h29a4 4 0 0 1 4 4l-2 34a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4l-2-34a4 4 0 0 1 4-4z" m="navy" t={2.8} />
        <Flat d={rr(18, 22, 27, 12, 2)} m="green" />
        <Line d="M22 28h10" c="#fff" w={2.4} />
        {[0, 1, 2].flatMap((r) =>
          [0, 1, 2].map((c) => (
            <path key={`${r}${c}`} d={rr(19.5 + c * 8.6, 38 + r * 6, 6.4, 4.2, 1.2)} fill={r === 2 ? ['#e4463e', '#f0bb3e', '#14a75e'][c] : '#e8eef4'} />
          )),
        )}
      </Tilt>
    </>
  ),
  productSell: (
    <>
      <path d="M22 24v-7a10 10 0 0 1 20 0v7" fill="none" stroke="#8a5709" strokeWidth="3.2" />
      <path d="M50 20l7 6 1 27-6 5z" fill="#044a2c" />
      <path d="M10 20h41l3 34a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4z" fill={grad('green')} />
      <path d="M10 20h22L18 58h-7a4 4 0 0 1-4-4z" fill="#fff" opacity="0.13" />
      <path d="M20 26v-8a10 10 0 0 1 20 0v8" fill="none" stroke="#f0bb3e" strokeWidth="3.2" strokeLinecap="round" />
      <Line d="M24 48v-4M30.5 48v-9M37 48V34" c="#fff" w={4} />
    </>
  ),

  // Stock
  simStock: (
    <>
      <At x={-6} y={10} s={0.76}><Sim m="blue" /></At>
      <At x={8} y={4} s={0.8}><Sim m="gold" /></At>
      <At x={19} y={9} s={0.84}><Sim /></At>
    </>
  ),
  productStock: (
    <>
      <Carton x={32} y={3} a={14} h={13} />
      <Carton x={17} y={27} a={14} h={15} />
      <Carton x={47} y={27} a={14} h={15} />
    </>
  ),
  stockTransfer: (
    <>
      <Carton x={29} y={5} a={23} h={25} />
      <Badge k="right" m="blue" />
    </>
  ),
  stockReturn: (
    <>
      <Carton x={29} y={5} a={23} h={25} />
      <Badge k="back" m="red" />
    </>
  ),
  stockReconcile: (
    <>
      <At x={-4} y={-1} s={0.94}><Clipboard /></At>
      <Carton x={46} y={31} a={13} h={12} />
    </>
  ),
  requisition: <><Clipboard /><Badge k="plus" m="blue" /></>,
  requisitionApprove: <><Clipboard /><Badge k="check" /></>,

  // Lifting & distribution
  demandRequest: (
    <>
      <At x={-5} y={0} s={0.96}><Paper m="blue" /></At>
      <At x={29} y={25} s={0.58}><Sim /></At>
    </>
  ),
  demandRecommend: (
    <>
      <At x={-4}><Paper m="purple" /></At>
      <g transform="rotate(38 46 38)">
        <Solid d="M42 12h8v32l-4 9-4-9z" m="navy" t={1.2} />
        <path d="M42 40h8v4l-4 9-4-9z" fill={grad('gold')} />
        <path d="M42 16h8v3h-8z" fill="#f0bb3e" />
      </g>
    </>
  ),
  demandApprove: (
    <>
      <path d="M6 50l28-9 26 8-28 11z" fill="#fff" stroke="#c5d0da" />
      <path d="M17 50l16-5 15 4.5-16 6z" fill="none" stroke="#14a75e" strokeWidth="1.6" />
      <Solid d={rr(14, 36, 34, 9, 3)} m="green" t={2} />
      <path d="M26 37c2-8-1-10-1-16h13c0 6-3 8-1 16z" fill={grad('leather')} />
      <circle cx="31.5" cy="15" r="11" fill={grad('leather')} />
      <path d="M24.5 13a8 8 0 0 1 5-5" stroke="#fff" strokeOpacity="0.65" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  ),
  depositSlip: <Bank />,
  depositVerify: <><Bank /><Badge k="check" /></>,
  invoiceGenerate: (
    <>
      <Solid d="M17 4h30v22H17z" m="white" t={1.2} />
      <Solid d={rr(6, 20, 50, 27, 5)} m="navy" t={2.6} />
      <circle cx="49" cy="27" r="1.9" fill="#6fe6a5" />
      <path d={rr(12, 33, 38, 4.5, 2)} fill="#050b15" />
      <Solid d="M15 35h32l2 24H13z" m="white" t={1} />
      <path d="M18 39h11v3.5H18z" fill="#14a75e" />
      <Line d="M19 47h25M18.6 52.5h16" c="#9aa9b6" w={2} />
    </>
  ),
  revenueAssurance: (
    <>
      <Solid d="M32 4l23 8v18c0 15-10 24-23 29C19 54 9 45 9 30V12z" m="green" t={2.2} />
      <path d="M32 4v55C19 54 9 45 9 30V12z" fill="#fff" opacity="0.14" />
      <path d="M32 9l18.5 6.4V30c0 12-7.8 19.4-18.5 23.8C21.3 49.4 13.5 42 13.5 30V15.4z" fill="none" stroke="#f0bb3e" strokeWidth="1.6" />
      <Coin x={32} y={30} r={12} />
    </>
  ),
  deliveryChallan: <Truck />,
  centralInventory: <Warehouse />,
  zonalInventory: (
    <>
      <Carton x={20} y={16} a={16} h={17} />
      <Block x={36} y={33} a={13} h={12} m="teal" />
      <At x={30} y={3} s={0.52}><Pin /></At>
    </>
  ),
  srRoute: (
    <>
      <FoldedMap />
      <path d="M12 49c9-12 14 4 21-7s6-12 13-13" fill="none" stroke="#e4463e" strokeWidth="2.6" strokeDasharray="4 3.4" strokeLinecap="round" />
      <circle cx="12" cy="49" r="3.4" fill={grad('blue')} stroke="#fff" />
      <At x={30} y={2} s={0.5}><Pin /></At>
    </>
  ),
  srAllocation: (
    <>
      <At x={-6} y={0} s={0.94}><Bust m="green" /></At>
      <Carton x={46} y={31} a={14} h={13} />
    </>
  ),

  // Finance
  commission: (
    <>
      <CoinStack x={16} y={50} n={4} r={11} />
      <CoinStack x={46} y={50} n={7} r={11} />
      <Coin x={29} y={41} r={14} />
    </>
  ),
  commissionStatement: (
    <>
      <At x={-4}><Paper m="gold" /></At>
      <Coin x={46} y={45} r={12.5} />
    </>
  ),
  wallet: (
    <>
      <g transform="rotate(-8 32 20)">
        <Solid d={rr(14, 8, 36, 22, 2)} m="green" t={1} />
        <Solid d={rr(10, 13, 38, 20, 2)} m="teal" t={1} />
      </g>
      <Solid d={rr(5, 20, 50, 36, 6)} m="leather" t={2.8} />
      <path d={rr(8, 23, 44, 30, 4)} fill="none" stroke="#e8b98f" strokeWidth="1" strokeDasharray="2.6 2" opacity="0.8" />
      <Solid d="M41 32h17v13H41a6.5 6.5 0 0 1 0-13z" m="leather" t={1.4} />
      <circle cx="43" cy="38.5" r="3" fill={grad('gold')} />
    </>
  ),
  paymentCollect: (
    <>
      <Tilt>
        <Solid d={rr(8, 9, 48, 25, 2.5)} m="teal" t={1.6} />
        <Solid d={rr(5, 18, 50, 27, 2.5)} m="green" t={2} />
        <path d={rr(8.5, 21.5, 43, 20, 1.5)} fill="none" stroke="#dfffee" strokeWidth="1.1" opacity="0.8" />
        <circle cx="30" cy="31.5" r="7.4" fill="#dfffee" opacity="0.9" />
        <text x="30" y="35.4" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#067243">৳</text>
      </Tilt>
      <CoinStack x={46} y={53} n={3} r={11} />
    </>
  ),
  settlement: (
    <>
      <Solid d={rr(18, 53, 28, 5, 2.5)} m="gold" t={1.2} />
      <Flat d={rr(30, 10, 4.4, 44, 2)} m="gold" />
      <path d="M8 21l48-7" stroke="#8a5709" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M8 20l48-7" stroke="#f0bb3e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="11" r="5" fill={grad('gold')} />
      <Line d="M11 21L3 40M11 21l9 19M53 14l-9 19M53 14l8 19" c="#7f8c9a" w={1.2} />
      <CoinStack x={11.5} y={36} n={2} r={6} />
      <path d="M1 40h21c-1 7-5 9-10.5 9S2 47 1 40z" fill={grad('silver')} />
      <Block x={52.5} y={24} a={6} h={6} m="green" />
      <path d="M42 33h21c-1 7-5 9-10.5 9S43 40 42 33z" fill={grad('silver')} />
    </>
  ),
  outstanding: (
    <>
      <Tilt>
        <Solid d="M14 5h35v50l-5.8-4-5.8 4-5.9-4-5.8 4-5.9-4L14 55z" m="white" />
        <Flat d={rr(19, 11, 25, 7, 1.8)} m="red" />
        <Line d="M20 25h12M20 31.5h12M20 38h9" c="#9aa9b6" w={2.2} />
        <Line d="M39 25h4M39 31.5h4" c="#e4463e" w={2.2} />
      </Tilt>
      <Badge k="alert" m="red" />
    </>
  ),
  subsidy: (
    <>
      <path d="M22 6c4 3 6-1 10 1s6-3 10-1l-5 13H27z" fill={grad('kraft')} />
      <Solid d="M26 19h12c12 8 18 18 18 27 0 9-7 12-24 12S8 55 8 46c0-9 6-19 18-27z" m="kraft" t={2} />
      <path d="M13 42c1-8 6-15 12-19" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Solid d={rr(24, 16, 16, 5, 2.5)} m="red" t={0.8} />
      <Coin x={32} y={40} r={11} />
    </>
  ),

  // Reports
  salesReport: <Bars />,
  transactions: (
    <>
      <Tilt>
        <Solid d="M14 5h35v50l-5.8-4-5.8 4-5.9-4-5.8 4-5.9-4L14 55z" m="white" />
        <Line d="M27 14h16M27 23.5h16M27 33h16M27 42.5h10" c="#9aa9b6" w={2.2} />
        {[14, 23.5, 33, 42.5].map((y, i) => (
          <circle key={y} cx="20.5" cy={y} r="2.7" fill={grad(i % 2 ? 'gold' : 'green')} />
        ))}
      </Tilt>
      <Badge k="swap" m="blue" />
    </>
  ),
  target: (
    <>
      <Solid d={disc(29, 34, 25)} m="red" t={2.4} />
      <circle cx="29" cy="34" r="19.5" fill={grad('white')} />
      <circle cx="29" cy="34" r="13.5" fill={grad('red')} />
      <circle cx="29" cy="34" r="7" fill={grad('white')} />
      <path d="M31 36l19-19" stroke="#04120c" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M29 34l21-21" stroke="#273a57" strokeWidth="3" strokeLinecap="round" />
      <path d="M47 16V8l7-6v8h8l-6 7z" fill={grad('gold')} stroke="#8a5709" strokeWidth="0.6" />
    </>
  ),
  performance: (
    <>
      <path d="M17 13H7c0 12 5 17 13 18M47 13h10c0 12-5 17-13 18" fill="none" stroke="#bd7f14" strokeWidth="3.8" />
      <Solid d="M15 6h34c0 19-4 31-17 31S15 25 15 6z" m="gold" t={1.8} />
      <path d="M20 10c0 10 2 17 6 21" stroke="#fff" strokeOpacity="0.8" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M32 12l2.3 4.7 5.2.7-3.8 3.6 1 5.2-4.7-2.5-4.7 2.5 1-5.2-3.8-3.6 5.2-.7z" fill="#fffbe6" />
      <path d="M29 37h7l2 9H27z" fill={grad('gold')} />
      <Solid d={rr(18, 46, 28, 11, 2)} m="navy" t={1.8} />
      <Flat d={rr(25, 49, 14, 4.5, 1)} m="gold" />
    </>
  ),

  // Campaigns
  campaigns: <Megaphone />,
  myCampaign: <><Megaphone /><Badge k="star" m="green" /></>,
  offers: (
    <>
      <Block x={32} y={17} a={23} h={20} m="red" />
      <path d="M18 33.5l6 3v20l-6-3zM46 33.5l-6 3v20l6-3z" fill="#f0bb3e" />
      <Block x={32} y={11} a={26} h={6} m="red" />
      <path d="M16.5 16.2l6-3L48.5 26l-6 3zM47.5 16.2l-6-3L15.5 26l6 3z" fill="#ffe08a" />
      <path d="M32 20C20 21 14 12 20 7s11 4 12 13zM32 20c12 1 18-8 12-13s-11 4-12 13z" fill={grad('gold')} stroke="#8a5709" strokeWidth="0.7" />
    </>
  ),

  // Service
  complaintCreate: <Bubble><Line d="M32 18v11M32 35.8v.1" c="#fff" w={5} /></Bubble>,
  complaintTrack: (
    <>
      <Bubble><Line d="M16 21h32M16 28h32M16 35h16" c="#fff" w={3} /></Bubble>
      <Badge k="clock" m="gold" />
    </>
  ),
  notifications: (
    <g transform="rotate(10 32 32)">
      <circle cx="32" cy="53" r="5.5" fill={grad('leather')} />
      <path d="M28 9a4 4 0 0 1 8 0v3h-8z" fill="#bd7f14" />
      <Solid d="M32 9c11 0 16 8 16 18 0 12 3 15 6 19 1 2 0 4-2 4H12c-2 0-3-2-2-4 3-4 6-7 6-19C16 17 21 9 32 9z" m="gold" t={1.8} />
      <path d="M22 38c1-10-1-17 6-23" stroke="#fff" strokeOpacity="0.8" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M12 45h40" stroke="#9a640c" strokeWidth="1.4" opacity="0.6" />
      <circle cx="47" cy="14" r="7.5" fill={grad('red')} stroke="#fff" strokeWidth="1.8" />
    </g>
  ),
  support: (
    <>
      <path d="M12 36V30a20 20 0 0 1 40 0v6" fill="none" stroke="#0a1322" strokeWidth="6" />
      <path d="M11.5 35V29.5a20 20 0 0 1 40 0V35" fill="none" stroke="#5b7296" strokeWidth="3.4" />
      <path d="M50 46c0 7-6 10-14 10" fill="none" stroke="#273a57" strokeWidth="3" />
      <Solid d={rr(27, 52, 11, 7, 3.5)} m="navy" t={0.8} />
      <Solid d={rr(6, 31, 13, 20, 5.5)} m="green" t={1.8} />
      <Solid d={rr(44, 31, 13, 20, 5.5)} m="green" t={1.8} />
    </>
  ),
  faq: (
    <>
      <Solid d={rr(10, 9, 42, 46, 7)} m="blue" t={3} />
      <Flat d={rr(15, 14, 32, 36, 4)} m="white" />
      <path d="M25.5 27a5.5 5.5 0 1 1 8.3 4.7c-1.9 1.1-2.8 2-2.8 4.3" fill="none" stroke="#2a5f9e" strokeWidth="4" strokeLinecap="round" />
      <path d="M31 42.5h.02" fill="none" stroke="#2a5f9e" strokeWidth="5" strokeLinecap="round" />
    </>
  ),

  // Channel
  retailerManage: <Shop />,
  retailerOnboard: <><Shop /><Badge k="plus" m="blue" /></>,
  retailerProvision: (
    <Tilt>
      <Solid d={rr(11, 6, 40, 51, 8)} m="navy" t={3} />
      <Flat d={rr(16, 11, 30, 32, 6)} m="screen" />
      <Line d="M23 33c-2-9 2-16 8-16s10 6 8 17M26.5 36c-2.5-9 0-14.5 4.5-14.5s6 5 4.5 15M30.8 38c-1-5-1-8 .2-11.5" c="#7df0b4" w={1.9} />
      <path d="M17 28h28" stroke="#ffd34d" strokeWidth="1.4" opacity="0.9" />
      <circle cx="31" cy="50" r="3" fill={grad('green')} />
    </Tilt>
  ),
  userManage: (
    <>
      <At x={-3} y={3} s={0.62}><Bust m="purple" /></At>
      <At x={28} y={3} s={0.62}><Bust m="gold" /></At>
      <At x={8} y={14} s={0.76}><Bust m="green" /></At>
    </>
  ),
  territory: (
    <>
      <FoldedMap />
      <At x={1} y={8} s={0.42}><Pin m="green" /></At>
      <At x={18} y={0} s={0.54}><Pin /></At>
      <At x={37} y={10} s={0.42}><Pin m="blue" /></At>
    </>
  ),
  fieldVisit: (
    <>
      <ellipse cx="32" cy="52" rx="25" ry="8.5" fill="#067243" />
      <ellipse cx="32" cy="50" rx="25" ry="8.5" fill={grad('green')} />
      <ellipse cx="32" cy="50" rx="13" ry="4.2" fill="#fff" opacity="0.4" />
      <At x={3} y={-1} s={0.9}><Pin /></At>
    </>
  ),
  posm: (
    <>
      <Flat d="M18 42h5v17h-5z" m="silver" />
      <Flat d="M42 42h5v17h-5z" m="silver" />
      <Solid d={rr(4, 8, 54, 36, 3)} m="navy" t={2.2} />
      <Flat d="M8 12h46v28H8z" m="green" />
      <path d="M8 40V12h30z" fill="#fff" opacity="0.14" />
      <Line d="M13 20h18M13 26.5h13" c="#fff" w={3} />
      <circle cx="43" cy="27" r="8" fill={grad('gold')} />
      <Line d="M18 8V4M32 8V4M46 8V4" c="#7f8c9a" w={2} />
    </>
  ),
  geofence: (
    <>
      <ellipse cx="32" cy="46" rx="28" ry="12.5" fill="#2f84e4" fillOpacity="0.22" />
      <path d="M4 46a28 12.5 0 0 1 56 0" fill="none" stroke="#1552a6" strokeWidth="2.6" strokeDasharray="5 3" />
      <At x={8} y={2} s={0.76}><Pin m="green" /></At>
      <path d="M4 46a28 12.5 0 0 0 56 0" fill="none" stroke="#2f84e4" strokeWidth="3.2" strokeDasharray="5 3" />
    </>
  ),
  deviceMonitor: (
    <>
      <Solid d="M25 42h13l3 13H22z" m="silver" t={1} />
      <Solid d={rr(16, 53, 31, 4.5, 2)} m="silver" t={1.2} />
      <Solid d={rr(4, 7, 54, 38, 4)} m="navy" t={2.4} />
      <Flat d={rr(7.5, 10.5, 47, 31, 2)} m="screen" />
      <Line d="M11 28h9l4-9 6 16 5-12 3 5h13" c="#7df0b4" w={2.5} />
      <path d="M9 10.5h25L7.5 37V12.5a2 2 0 0 1 1.5-2z" fill="#fff" opacity="0.12" />
    </>
  ),
}

export const ServiceArt = memo(function ServiceArt({ id }: { id: string }) {
  return (
    <svg className="service-art" viewBox="0 0 68 68" aria-hidden="true" focusable="false">
      <ellipse cx="34" cy="60.5" rx="29" ry="6" fill="url(#sa-shadow)" />
      <g transform="translate(1 1)">{ART[id]}</g>
    </svg>
  )
})
