import * as THREE from 'three'

/** Genel uçuş yolu: (x, z) ara noktaları + hız profili (kt) + irtifa profili (ft).
 *  Konum, hızın zamana göre integrali ile yol boyunca ilerler; yol sonu = çarpışma anı. */
export type PathSpec = {
  wp: [number, number][]
  spd: [number, number][]
  alt: [number, number][]
  impact: number
  /** başlangıç zamanı (sim saniyesi); varsayılan 0 */
  start?: number
  /** yatış sınırı (radyan) */
  maxRoll?: number
}

export type FlightState = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; kt: number; altFt: number; crashed: boolean }

export const FT = 0.3048

const lerpProfile = (prof: [number, number][], t: number, smooth = true) => {
  if (t <= prof[0][0]) return prof[0][1]
  for (let i = 0; i < prof.length - 1; i++) {
    const [t0, a0] = prof[i]
    const [t1, a1] = prof[i + 1]
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0)
      const e = smooth ? f * f * (3 - 2 * f) : f
      return a0 + (a1 - a0) * e
    }
  }
  return prof[prof.length - 1][1]
}

export function makePath(spec: PathSpec) {
  const { wp, spd, alt, impact, start = 0, maxRoll = 0.55 } = spec
  const curve = new THREE.CatmullRomCurve3(
    wp.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  )
  const kt = (t: number) => lerpProfile(spd, t, false)
  const n = Math.ceil(impact - start)
  const cum: number[] = [0]
  for (let i = 1; i <= n; i++) cum[i] = cum[i - 1] + kt(start + i - 0.5) * 0.5144
  const scale = 1 / cum[n]
  const param = (t: number) => {
    const s = t - start
    if (s <= 0) return 0
    if (s >= n) return 1
    const i = Math.floor(s)
    return (cum[i] + (cum[i + 1] - cum[i]) * (s - i)) * scale
  }
  const altFt = (t: number) => lerpProfile(alt, t)
  const p0 = new THREE.Vector3()
  const p1 = new THREE.Vector3()
  const p2 = new THREE.Vector3()
  function state(t: number): FlightState {
    const tc = Math.min(t, impact)
    curve.getPointAt(param(tc), p0)
    curve.getPointAt(param(tc - 1), p1)
    curve.getPointAt(param(tc + 1), p2)
    const vx = (p2.x - p1.x) / 2
    const vz = (p2.z - p1.z) / 2
    const yaw = Math.atan2(-vz, vx)
    const h1 = Math.atan2(-(p0.z - p1.z), p0.x - p1.x)
    const h2 = Math.atan2(-(p2.z - p0.z), p2.x - p0.x)
    let dh = h2 - h1
    if (dh > Math.PI) dh -= 2 * Math.PI
    if (dh < -Math.PI) dh += 2 * Math.PI
    const v = Math.max(Math.hypot(vx, vz), 1)
    const roll = THREE.MathUtils.clamp(Math.atan((v * dh) / 9.81), -maxRoll, maxRoll)
    const a = altFt(tc)
    const vs = ((altFt(tc + 1) - altFt(tc - 1)) / 2) * FT
    const pitch = Math.atan2(vs, v) + 0.03
    return { x: p0.x, y: a * FT, z: p0.z, yaw, pitch, roll: -roll, kt: kt(tc), altFt: a, crashed: t >= impact }
  }
  /** yol üzerinde n örnek (irtifa perdesi ve yer izi için) */
  function samples(step: number) {
    const out: FlightState[] = []
    for (let t = start; t <= impact; t += step) out.push(state(t))
    return out
  }
  return { state, altFt, kt, samples, impact, start }
}
