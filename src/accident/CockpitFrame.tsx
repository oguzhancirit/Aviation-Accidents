import { useEffect, useState } from 'react'

/** Ekran boyutu; kokpit çerçevesini sahnenin görünen orta alanına oturtmak için */
function useViewport() {
  const [s, set] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const on = () => set({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return s
}

/** Analog gösterge: yuvarlak kadran + ibre (değer 0..1 → açı) */
function Gauge({ x, y, r, v, label }: { x: number; y: number; r: number; v: number; label: string }) {
  const a = (-225 + 270 * Math.min(1, Math.max(0, v))) * (Math.PI / 180)
  const ticks = Array.from({ length: 13 }, (_, i) => (-225 + i * 22.5) * (Math.PI / 180))
  return (
    <g>
      <circle cx={x} cy={y} r={r + 3} fill="#121417" stroke="#2c3238" strokeWidth={2} />
      <circle cx={x} cy={y} r={r} fill="#07090b" />
      {ticks.map((t, i) => (
        <line key={i} x1={x + Math.cos(t) * r * 0.82} y1={y + Math.sin(t) * r * 0.82} x2={x + Math.cos(t) * r * 0.95} y2={y + Math.sin(t) * r * 0.95} stroke="#a9b2bb" strokeWidth={i % 2 ? 1 : 1.8} opacity={0.7} />
      ))}
      <line x1={x} y1={y} x2={x + Math.cos(a) * r * 0.78} y2={y + Math.sin(a) * r * 0.78} stroke="#f2f2f2" strokeWidth={2.2} strokeLinecap="round" />
      <circle cx={x} cy={y} r={r * 0.09} fill="#3a4148" />
      <text x={x} y={y + r * 0.45} textAnchor="middle" fill="#7d8790" fontSize={Math.max(7, r * 0.2)} fontFamily="Inter Variable, sans-serif">
        {label}
      </text>
    </g>
  )
}

/** Yapay ufuk (ADI): mavi gök / kahverengi yer, yunuslama + yatış */
function Adi({ x, y, r, pitch, roll }: { x: number; y: number; r: number; pitch: number; roll: number }) {
  const id = `adi${Math.round(x)}`
  const off = Math.max(-0.8, Math.min(0.8, pitch / 0.5)) * r
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y} r={r + 3} fill="#121417" stroke="#2c3238" strokeWidth={2} />
      <g clipPath={`url(#${id})`}>
        <g transform={`rotate(${(-roll * 180) / Math.PI} ${x} ${y}) translate(0 ${off})`}>
          <rect x={x - r * 2} y={y - r * 2} width={r * 4} height={r * 2} fill="#2d6fa8" />
          <rect x={x - r * 2} y={y} width={r * 4} height={r * 2} fill="#7a5233" />
          <line x1={x - r * 2} y1={y} x2={x + r * 2} y2={y} stroke="#fff" strokeWidth={1.5} />
          {[-2, -1, 1, 2].map((k) => (
            <line key={k} x1={x - r * 0.22} x2={x + r * 0.22} y1={y - k * r * 0.22} y2={y - k * r * 0.22} stroke="#fff" strokeWidth={1} opacity={0.8} />
          ))}
        </g>
      </g>
      <path d={`M${x - r * 0.6} ${y} h${r * 0.38} l${r * 0.08} ${r * 0.1} M${x + r * 0.6} ${y} h${-r * 0.38} l${-r * 0.08} ${r * 0.1}`} stroke="#ffb020" strokeWidth={3} fill="none" />
      <circle cx={x} cy={y} r={2.5} fill="#ffb020" />
    </g>
  )
}

export type CockpitData = {
  /** Panel üzerindeki küçük etiket */
  label: string
  /** gösterge hızı (kt) */
  ias: number
  /** irtifa (ft) */
  alt: number
  pitch?: number
  roll?: number
  /** ön camda yağış (kar/yağmur) çizgileri */
  precip?: 'snow' | 'rain' | null
  /** gece: göstergeler hafif aydınlatmalı */
  night?: boolean
  /** ek uyarı ışığı (örn. burun dikmesi lambası) */
  annunciator?: { text: string; color: string } | null
}

/**
 * Kaptan koltuğundan genel bir jet kokpiti: sol ön cam (L1), orta dikme, sağ ön cam (R1),
 * sol yan cam (L2), siper (glareshield) ve kaptan gösterge paneli.
 * Çerçeve, 3D sahnenin panellerin arasında kalan görünen kısmına göre konumlanır.
 */
/** camda düzensiz kar taneleri (tohumlu; desen 337×263 tekrarı göze batmasın diye düzensiz boyutlu) */
const SNOW: [number, number, number, number][] = (() => {
  let a = 1982
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647)
  return Array.from({ length: 46 }, () => [r() * 337, r() * 263, 0.5 + r() * r() * 2.6, 0.25 + r() * 0.5] as [number, number, number, number])
})()

export default function CockpitFrame({ data, left = 452, right = 392 }: { data: CockpitData; left?: number; right?: number }) {
  const { w: W, h: H } = useViewport()
  const desk = W >= 760
  const l = desk ? left : 0
  const r = W >= 1180 ? right : 0
  const w = W - l - r
  const cx = l + w / 2
  const u = Math.min(w, H * 1.25) // çerçeve ölçeği
  const top = H * 0.1
  const gs = H * 0.6 // siper çizgisi

  // pencere köşeleri
  const L1 = [
    [cx - u * 0.55, top + u * 0.07],
    [cx + u * 0.2, top],
    [cx + u * 0.19, gs - u * 0.02],
    [cx - u * 0.5, gs + u * 0.02],
  ]
  const R1 = [
    [cx + u * 0.27, top + u * 0.005],
    [cx + u * 0.9, top + u * 0.1],
    [cx + u * 0.84, gs + u * 0.03],
    [cx + u * 0.26, gs - u * 0.02],
  ]
  const L2 = [
    [cx - u * 1.2, top + u * 0.16],
    [cx - u * 0.66, top + u * 0.1],
    [cx - u * 0.61, gs + u * 0.03],
    [cx - u * 1.15, gs + u * 0.12],
  ]
  const poly = (p: number[][]) => `M${p.map((q) => q.join(' ')).join(' L')} Z`
  const frame = `M0 0 H${W} V${H} H0 Z ${poly(L1)} ${poly(R1)} ${poly(L2)}`

  const pr = Math.max(16, u * 0.05) // gösterge yarıçapı
  const py = gs + (H - gs) * 0.42
  const g0 = cx - u * 0.2
  const lamp = data.night ? 0.9 : 0.6

  return (
    <div className="cockpit-frame" aria-hidden>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <linearGradient id="ck-frame" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#24282d" />
            <stop offset="0.55" stopColor="#15181b" />
            <stop offset="1" stopColor="#0b0c0e" />
          </linearGradient>
          <linearGradient id="ck-panel" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#1c2024" />
            <stop offset="1" stopColor="#0e1012" />
          </linearGradient>
          <linearGradient id="ck-glass" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.07" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#9fb8d0" stopOpacity="0.06" />
          </linearGradient>
          <pattern id="ck-snow" width="337" height="263" patternUnits="userSpaceOnUse">
            {SNOW.map(([x, y, r, o], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
            ))}
          </pattern>
          <linearGradient id="ck-ice" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0.72" stopColor="#eef3f7" stopOpacity="0" />
            <stop offset="1" stopColor="#eef3f7" stopOpacity="0.32" />
          </linearGradient>
          <pattern id="ck-rain" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M5 4 l2 7 M24 18 l2 9 M33 2 l1 5 M14 28 l2 8" stroke="#dfe8f0" strokeOpacity="0.35" strokeWidth="1" />
          </pattern>
        </defs>

        {/* cam yansıması ve yağış */}
        {[L1, R1].map((p, i) => (
          <path key={i} d={poly(p)} fill="url(#ck-glass)" />
        ))}
        {data.precip && [L1, R1, L2].map((p, i) => <path key={i} d={poly(p)} fill={`url(#ck-${data.precip})`} />)}
        {data.precip === 'snow' && [L1, R1, L2].map((p, i) => <path key={'i' + i} d={poly(p)} fill="url(#ck-ice)" />)}

        {/* gövde çerçevesi */}
        <path d={frame} fill="url(#ck-frame)" fillRule="evenodd" />
        {/* pencere contaları */}
        {[L1, R1, L2].map((p, i) => (
          <path key={i} d={poly(p)} fill="none" stroke="#3b4148" strokeWidth={Math.max(3, u * 0.008)} strokeLinejoin="round" />
        ))}
        {/* silecek (park konumunda) */}
        <line x1={L1[3][0] + u * 0.06} y1={L1[3][1] - u * 0.012} x2={L1[3][0] + u * 0.24} y2={L1[3][1] - u * 0.075} stroke="#090a0b" strokeWidth={Math.max(3, u * 0.007)} strokeLinecap="round" />
        {/* yedek pusula, orta dikme üstünde */}
        <rect x={cx + u * 0.205} y={top + u * 0.02} width={u * 0.05} height={u * 0.035} rx={3} fill="#0d0f11" stroke="#353b41" />

        {/* siper (glareshield) */}
        <path d={`M${l - 20} ${gs + u * 0.04} Q${cx} ${gs - u * 0.035} ${W - r + 20} ${gs + u * 0.04} L${W - r + 20} ${gs + u * 0.1} Q${cx} ${gs + u * 0.03} ${l - 20} ${gs + u * 0.1} Z`} fill="#08090a" />
        {/* mod kontrol paneli şeridi */}
        <rect x={cx - u * 0.2} y={gs + u * 0.03} width={u * 0.4} height={u * 0.028} rx={3} fill="#1b1f23" stroke="#2c3238" />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={cx - u * 0.18 + i * u * 0.04} y={gs + u * 0.038} width={u * 0.022} height={u * 0.012} rx={1.5} fill="#2f353b" />
        ))}

        {/* gösterge paneli */}
        <path d={`M${l - 20} ${gs + u * 0.1} Q${cx} ${gs + u * 0.03} ${W - r + 20} ${gs + u * 0.1} V${H} H${l - 20} Z`} fill="url(#ck-panel)" />
        <g opacity={lamp}>
          <Gauge x={g0 - pr * 2.45} y={py} r={pr} v={Math.min(1, data.ias / 400)} label="IAS" />
          <Adi x={g0} y={py} r={pr * 1.15} pitch={data.pitch ?? 0} roll={data.roll ?? 0} />
          <Gauge x={g0 + pr * 2.45} y={py} r={pr} v={((data.alt % 1000) + 1000) % 1000 / 1000} label="ALT" />
          <Gauge x={g0} y={py + pr * 2.55} r={pr * 0.95} v={0.5} label="HSI" />
          <Gauge x={g0 + pr * 4.9} y={py} r={pr * 0.8} v={0.5} label="VSI" />
          {[0, 1, 2, 3].map((k) => (
            <Gauge key={k} x={cx + u * 0.12 + k * pr * 1.6} y={py + pr * 0.1} r={pr * 0.62} v={0.25 + (data.ias > 30 ? 0.45 : 0.1)} label="EPR" />
          ))}
        </g>
        {data.annunciator && (
          <g>
            <rect x={g0 - pr * 4.2} y={py + pr * 1.9} width={pr * 2.4} height={pr * 0.8} rx={3} fill="#0a0b0c" stroke="#2c3238" />
            <rect x={g0 - pr * 4.05} y={py + pr * 2.0} width={pr * 2.1} height={pr * 0.6} rx={2} fill={data.annunciator.color} opacity={0.9} />
            <text x={g0 - pr * 3.0} y={py + pr * 2.42} textAnchor="middle" fontSize={Math.max(8, pr * 0.28)} fontWeight={800} fill="#111" fontFamily="Inter Variable, sans-serif">
              {data.annunciator.text}
            </text>
          </g>
        )}
        <text x={cx} y={gs + u * 0.088} textAnchor="middle" fill="#4f5861" fontSize={11} fontFamily="Inter Variable, sans-serif">
          {data.label} · kaptan koltuğu · temsili kokpit
        </text>
      </svg>
    </div>
  )
}
