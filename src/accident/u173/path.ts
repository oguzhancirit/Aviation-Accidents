import { makePath } from '../flightPath'

/** Sahne çerçevesi: metre, x doğu, -z kuzey; orijin PDX pistleri ortası. Sim 0 = 17:05:00 PST */
export const T0 = 17 * 3600 + 5 * 60
export const at = (hms: string) => {
  const [h, m, s] = hms.split(':').map(Number)
  return h * 3600 + m * 60 + (s || 0) - T0
}
export const GEAR = at('17:09:00')
export const HOLD = at('17:12:00')
export const EXIT = at('18:04:00')
export const ENG4 = at('18:06:40')
export const TWO = at('18:13:21')
export const MAYDAY = at('18:13:50')
export const IMPACT = at('18:15:00')
export const END = IMPACT + 50

/** Kaza yeri: PDX'in ≈ 6 NM DGD'si, ağaçlık yerleşim alanı (şematik) */
export const CRASH_SITE: [number, number] = [10500, 3000]

// bekleme paterni: batı ayağı x=10 km (kuzeye), doğu ayağı x=14 km (güneye), z 20–30 km; sağa dönüşlü
const LAPS = 9
const hold: [number, number][] = []
for (let i = 0; i < LAPS; i++) {
  hold.push([14000, 21000], [14000, 29000], [13300, 30700], [12000, 31300], [10700, 30700], [10000, 29000], [10000, 21000], [10700, 19300], [12000, 18700], [13300, 19300])
}

export const u173 = makePath({
  wp: [
    [36000, 3500],
    [26000, 2500],
    [19000, 4500],
    [14500, 11000],
    [13300, 19300],
    ...hold,
    [10000, 21000],
    [10400, 15000],
    [13000, 10500],
    [20000, 8500],
    [28000, 7500],
    [33000, 4000],
    [27000, 1500],
    [18000, 1800],
    CRASH_SITE,
  ],
  spd: [
    [0, 200],
    [GEAR, 175],
    [HOLD, 175],
    [EXIT, 180],
    [TWO, 165],
    [IMPACT, 140],
  ],
  alt: [
    [0, 6000],
    [GEAR, 5000],
    [ENG4 + 60, 5000],
    [TWO, 3200],
    [MAYDAY, 2600],
    [IMPACT, 0],
  ],
  impact: IMPACT,
})

/** çalışan motor sayısı (CVR ifadelerine göre; ara anlar yaklaşık) */
export function enginesRunning(t: number) {
  if (t >= IMPACT) return 0
  if (t >= MAYDAY) return 0
  if (t >= TWO) return 2 - Math.min(2, Math.floor((t - TWO) / 15))
  if (t >= ENG4 + 30) return 3
  if (t >= ENG4) return 3
  return 4
}

export function u173Parts(t: number) {
  if (t < IMPACT) return null
  const k = Math.min(1, (t - IMPACT) / 2.5)
  type P = [number, number, number, number, number, number]
  return {
    nose: [8 * k, -1.2 * k, 1 * k, 0.04 * k, 0.05 * k, -0.08 * k] as P,
    mid: [0, -0.8 * k, 0, 0, 0, 0] as P,
    aft: [-6 * k, -0.5 * k, -1.5 * k, -0.04 * k, -0.08 * k, 0.03 * k] as P,
    wingL: [-3 * k, -1 * k, -4 * k, 0.15 * k, 0.1 * k, 0] as P,
    wingR: [2 * k, -0.6 * k, 2 * k, -0.06 * k, -0.04 * k, 0] as P,
  }
}
