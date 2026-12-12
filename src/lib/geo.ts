import * as THREE from 'three'
import type { LatLon } from '../data/accidents'

const D = Math.PI / 180

/** three-globe ile aynı eşleme: SphereGeometry + equirectangular doku */
export function latLonToVec3(lat: number, lon: number, r = 1): THREE.Vector3 {
  const phi = (90 - lat) * D
  const theta = (lon + 180) * D
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta))
}

/** Büyük daire yayı; yükseklik mesafeyle orantılı */
export function arcPoints(a: LatLon, b: LatLon, n = 96): THREE.Vector3[] {
  const va = latLonToVec3(a.lat, a.lon).normalize()
  const vb = latLonToVec3(b.lat, b.lon).normalize()
  const ang = va.angleTo(vb)
  const h = 0.02 + 0.22 * (ang / Math.PI)
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const v = slerp(va, vb, ang, t)
    pts.push(v.multiplyScalar(1 + h * Math.sin(Math.PI * t)))
  }
  return pts
}

function slerp(a: THREE.Vector3, b: THREE.Vector3, ang: number, t: number) {
  if (ang < 1e-6) return a.clone()
  const s = Math.sin(ang)
  return a.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).add(b.clone().multiplyScalar(Math.sin(t * ang) / s))
}

/** sim saniyesi → "h:mm:ss"; t0 = sim 0'ın günün saniyesi cinsinden karşılığı */
export function fmtClock(simT: number, t0 = 16 * 3600 + 56 * 60) {
  const total = (t0 + Math.max(0, Math.floor(simT))) % 86400
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
