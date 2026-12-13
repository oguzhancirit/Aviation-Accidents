import * as THREE from 'three'

/** Eastern 401 — sahne çerçevesi: metre; x doğu, −z kuzey, y irtifa. Orijin: Miami Uluslararası (MIA).
 *  Sim saati: saniye, 0 = 23:32:00 EST. Çarpışma 23:42:12 = 612 s.
 *  Rota ve irtifa profili ŞEMATİKTİR: anahtar anlar (2.000 ft'te seviye, 23:40:38 irtifa uyarısı ≈1.750 ft,
 *  23:41:40 radarda ≈900 ft, 23:42:12 çarpışma) NTSB raporunda yaygın alıntılanan değerlere göre yerleştirildi. */

export const T0 = 23 * 3600 + 32 * 60
export const at = (hms: string) => {
  const [h, m, s] = hms.split(':').map(Number)
  return h * 3600 + m * 60 + (s || 0) - T0
}
export const IMPACT = at('23:42:12')
export const END = IMPACT + 60
export const CHIME = at('23:40:38')
export const ATC_CALL = at('23:41:40')
export const FT = 0.3048

/** (x, z) ara noktaları: MIA 9L yaklaşması → pas geçme → kuzey → batı (Everglades) → sola 180 dönüşü */
const WP: [number, number][] = [
  [-9000, 400],
  [-800, 0],
  [2200, -700],
  [2800, -3300],
  [900, -6100],
  [-5600, -9100],
  [-14000, -11300],
  [-22300, -12200],
  [-28300, -12400],
  [-29400, -12000],
  [-30000, -11000],
]

/** (t, kt) hız profili — çarpışmada ≈ 227 kt (rapor) */
const SPD: [number, number][] = [
  [0, 140],
  [124, 145],
  [200, 165],
  [540, 165],
  [612, 227],
]

/** (t, ft) irtifa profili */
const ALT: [number, number][] = [
  [0, 1500],
  [90, 1200],
  [125, 1200],
  [185, 2000],
  [380, 2000],
  [CHIME, 1750],
  [ATC_CALL, 900],
  [IMPACT, 0],
]

const curve = new THREE.CatmullRomCurve3(
  WP.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal',
)

function kt(t: number) {
  for (let i = 0; i < SPD.length - 1; i++) {
    const [t0, v0] = SPD[i]
    const [t1, v1] = SPD[i + 1]
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
  }
  return SPD[SPD.length - 1][1]
}
/** 1 sn adımlı kümülatif mesafe; çarpışma noktası yolun sonuna denk gelecek biçimde ölçeklenir */
const CUM: number[] = [0]
for (let i = 1; i <= Math.ceil(IMPACT); i++) CUM[i] = CUM[i - 1] + ((kt(i - 0.5) * 0.5144))
const SCALE = 1 / CUM[Math.ceil(IMPACT)]

function param(t: number) {
  if (t <= 0) return 0
  if (t >= IMPACT) return 1
  const i = Math.floor(t)
  return (CUM[i] + (CUM[i + 1] - CUM[i]) * (t - i)) * SCALE
}

export function altFt(t: number) {
  if (t <= ALT[0][0]) return ALT[0][1]
  for (let i = 0; i < ALT.length - 1; i++) {
    const [t0, a0] = ALT[i]
    const [t1, a1] = ALT[i + 1]
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0)
      // son bölüm hızlanan alçalma
      const e = i === ALT.length - 2 ? f * f * 0.5 + f * 0.5 : f * f * (3 - 2 * f)
      return a0 + (a1 - a0) * e
    }
  }
  return 0
}

export type E401State = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; kt: number; altFt: number; crashed: boolean }

const p0 = new THREE.Vector3()
const p1 = new THREE.Vector3()
const p2 = new THREE.Vector3()

export function e401State(t: number): E401State {
  const tc = Math.min(t, IMPACT)
  const u = param(tc)
  curve.getPointAt(Math.min(u, 1), p0)
  curve.getPointAt(Math.max(0, Math.min(1, param(tc - 1))), p1)
  curve.getPointAt(Math.min(1, param(tc + 1)), p2)
  const vx = (p2.x - p1.x) / 2
  const vz = (p2.z - p1.z) / 2
  const yaw = Math.atan2(-vz, vx)
  // yatış: dönüş hızından (koordineli dönüş)
  const h1 = Math.atan2(-(p0.z - p1.z), p0.x - p1.x)
  const h2 = Math.atan2(-(p2.z - p0.z), p2.x - p0.x)
  let dh = h2 - h1
  if (dh > Math.PI) dh -= 2 * Math.PI
  if (dh < -Math.PI) dh += 2 * Math.PI
  const v = Math.hypot(vx, vz)
  const roll = THREE.MathUtils.clamp(Math.atan((v * dh) / 9.81), -0.55, 0.55)
  const a = altFt(tc)
  const vs = (altFt(tc + 1) - altFt(tc - 1)) / 2 * FT
  const pitch = Math.atan2(vs, Math.max(v, 1)) + 0.03
  return { x: p0.x, y: a * FT, z: p0.z, yaw, pitch, roll: -roll, kt: kt(tc), altFt: a, crashed: t >= IMPACT }
}

/** Çarpışma sonrası parçaların yerel konumları (kanat ve gövde dağılır) */
export function e401Parts(t: number) {
  if (t < IMPACT) return null
  const k = Math.min(1, (t - IMPACT) / 3)
  return {
    nose: [60 * k, -2.5 * k, -10 * k, 0.1 * k, 0.5 * k, 0.25 * k] as [number, number, number, number, number, number],
    mid: [10 * k, -3 * k, 6 * k, -0.15 * k, -0.2 * k, 0.05 * k] as [number, number, number, number, number, number],
    aft: [-35 * k, -2 * k, 14 * k, 0.05 * k, -0.4 * k, -0.1 * k] as [number, number, number, number, number, number],
    wingL: [-15 * k, -2 * k, -22 * k, 0.4 * k, 0.6 * k, 0] as [number, number, number, number, number, number],
    wingR: [25 * k, -2 * k, 30 * k, -0.3 * k, -0.5 * k, 0.1 * k] as [number, number, number, number, number, number],
  }
}

export const CRASH_SITE: [number, number] = [-30000, -11000]
