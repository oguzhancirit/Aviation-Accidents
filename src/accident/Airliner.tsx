import { useFrame, type ThreeElements } from '@react-three/fiber'
import { forwardRef, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

/** Parametrik jet yolcu uçağı (L-1011, DC-8, 737-200 …). Ölçüler metre.
 *  İleri yön +x, yukarı +y. Orijin: ana iniş takımı altında yer seviyesi. */
export type AirlinerSpec = {
  /** burun ucu ve kuyruk ucu x */
  x1: number
  x0: number
  r: number
  /** gövde ekseni yüksekliği (takımlar açık) */
  cy: number
  nose: number
  tail: number
  tailR: number
  /** kuyruk konisinin yukarı kalkışı (m) */
  tailUp: number
  wing: { x: number; root: number; tip: number; semi: number; sweep: number; y: number; dihedral: number; t: number }
  hstab: { x: number; root: number; tip: number; semi: number; sweep: number; y: number }
  fin: { x: number; root: number; tip: number; h: number; sweep: number; y: number }
  engines: { x: number; z: number; y: number; r: number; len: number; pylon: number }[]
  /** L-1011: gövde üstündeki S-kanallı orta motor */
  tailEngine?: { x: number; r: number; len: number }
  gear: { nose: number; main: [number, number][] }
  windows: { from: number; to: number; pitch: number }
  /** gövdenin üç parçaya ayrıldığı x'ler (burun | orta | kuyruk) */
  cuts: [number, number]
}

export type AirlinerLivery = {
  top: string
  belly: string
  /** yükseklik bantları: e −1 (karın) … +1 (tavan); rise > 0 ise kuyruğa doğru yükselir (hokey sopası) */
  stripes: { e0: number; e1: number; color: string; rise?: number }[]
  windowE: number
  title: string
  titleColor: string
  titleFont: string
  reg: string
  tail: string
  tailArt: 'eastern' | 'united' | 'airflorida' | 'plain'
  wing: string
}

const tex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function liveryCanvases(spec: AirlinerSpec, l: AirlinerLivery) {
  const W = 256
  const H = 1024
  const L = spec.x1 - spec.x0
  const body = document.createElement('canvas')
  body.width = W
  body.height = H
  const g = body.getContext('2d')!
  const img = g.createImageData(W, H)
  const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const top = parse(l.top)
  const belly = parse(l.belly)
  const stripes = l.stripes.map((s) => ({ ...s, c: parse(s.color) }))
  for (let py = 0; py < H; py++) {
    const v = 1 - (py + 0.5) / H // 0 kuyruk … 1 burun
    const x = spec.x0 + v * L
    const tailK = Math.max(0, (spec.x0 + spec.tail * 1.4 - x) / (spec.tail * 1.4))
    for (let px = 0; px < W; px++) {
      const u = (px + 0.5) / W
      const e = -Math.sin(2 * Math.PI * u)
      let c = e > -0.3 ? top : belly
      for (const s of stripes) {
        const lift = (s.rise ?? 0) * tailK * tailK
        if (e > s.e0 + lift && e <= s.e1 + lift) c = s.c
      }
      const i = (py * W + px) * 4
      img.data[i] = c[0]
      img.data[i + 1] = c[1]
      img.data[i + 2] = c[2]
      img.data[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  // pencereler ve kapılar (iki yanda)
  const glow = document.createElement('canvas')
  glow.width = W
  glow.height = H
  const gg = glow.getContext('2d')!
  gg.fillStyle = '#000'
  gg.fillRect(0, 0, W, H)
  const uA = Math.asin(-l.windowE) / (2 * Math.PI)
  for (const uc of [(1 + uA) % 1, 0.5 - uA]) {
    for (let x = spec.windows.from; x < spec.windows.to; x += spec.windows.pitch) {
      const py = (1 - (x - spec.x0) / L) * H
      g.fillStyle = '#121820'
      g.fillRect(uc * W - 2, py - 2.5, 4, 5)
      gg.fillStyle = '#ffdca0'
      gg.fillRect(uc * W - 2, py - 2.5, 4, 5)
    }
    // kokpit camları
    const pc = (1 - (spec.x1 - spec.nose * 0.55 - spec.x0) / L) * H
    g.fillStyle = '#0b1016'
    g.fillRect(uc * W - 7, pc - 8, 14, 10)
  }
  return { body: tex(body), glow: tex(glow) }
}

function textCanvas(text: string, color: string, font: string) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 192
  const g = c.getContext('2d')!
  g.font = font
  g.fillStyle = color
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillText(text, 512, 100)
  return tex(c)
}

/** Dikey kuyruk süsü: kuyruk çokgeninin içine kırpılmış çizim */
function tailCanvas(spec: AirlinerSpec, l: AirlinerLivery) {
  const f = spec.fin
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const minX = f.x - f.root
  const maxX = f.x
  const w = maxX - minX + 0.0001
  const P = (x: number, y: number): [number, number] => [((x - minX) / w) * S, (1 - y / f.h) * S]
  g.save()
  g.beginPath()
  g.moveTo(...P(f.x, 0))
  g.lineTo(...P(f.x - f.sweep, f.h))
  g.lineTo(...P(f.x - f.sweep - f.tip, f.h))
  g.lineTo(...P(f.x - f.root, 0))
  g.closePath()
  g.clip()
  g.fillStyle = l.tail
  g.fillRect(0, 0, S, S)
  const band = (off0: number, off1: number, color: string) => {
    // ön kenara paralel bant (hokey sopası)
    g.fillStyle = color
    g.beginPath()
    g.moveTo(...P(f.x - off0, 0))
    g.lineTo(...P(f.x - f.sweep - off0 * (f.tip / f.root), f.h))
    g.lineTo(...P(f.x - f.sweep - off1 * (f.tip / f.root), f.h))
    g.lineTo(...P(f.x - off1, 0))
    g.closePath()
    g.fill()
  }
  if (l.tailArt === 'eastern') {
    band(0.6, 2.1, '#0b3a8c')
    band(2.1, 3.4, '#3e9ad6')
  } else if (l.tailArt === 'airflorida') {
    band(0.8, 2.0, '#1f4e9a')
    band(2.0, 3.0, '#2f9a55')
  } else if (l.tailArt === 'plain') {
    // düz kuyruk (temsili, başka şirketlerin uçakları için)
  } else {
    // United "lale" (tulip) U amblemi — şematik
    const cx = S * 0.52
    const cy = S * 0.5
    g.lineWidth = S * 0.075
    g.lineCap = 'round'
    for (const [col, k] of [
      ['#1d3f8f', 1],
      ['#d71f26', 0.62],
    ] as const) {
      g.strokeStyle = col
      g.beginPath()
      g.moveTo(cx - S * 0.18 * k, cy - S * 0.2)
      g.lineTo(cx - S * 0.18 * k, cy)
      g.arc(cx, cy, S * 0.18 * k, Math.PI, 0, true)
      g.lineTo(cx + S * 0.18 * k, cy - S * 0.2)
      g.stroke()
    }
  }
  g.restore()
  g.fillStyle = '#2b2f36'
  g.font = '600 34px Inter Variable, Arial, sans-serif'
  g.textAlign = 'center'
  const [rx, ry] = P(f.x - f.root * 0.55, f.h * 0.12)
  g.fillText(l.reg, rx, ry)
  return tex(c)
}

function trapezoid(le: number, root: number, tip: number, semi: number, sweep: number) {
  const s = new THREE.Shape()
  s.moveTo(le, 0)
  s.lineTo(le - sweep, semi)
  s.lineTo(le - sweep - tip, semi)
  s.lineTo(le - root, 0)
  s.closePath()
  return s
}

export type Pose = [number, number, number, number, number, number]
export type AirlinerLights = { nav?: boolean; beacon?: boolean; strobe?: boolean; landing?: boolean; cabin?: boolean }

type Props = ThreeElements['group'] & {
  spec: AirlinerSpec
  livery: AirlinerLivery
  lights?: AirlinerLights
  /** çarpışma sonrası parça konumları (yerel çerçevede ötelenme + dönme) */
  parts?: { nose?: Pose; mid?: Pose; aft?: Pose; wingL?: Pose; wingR?: Pose } | null
  gearDown?: boolean
  damage?: number
}

const Airliner = forwardRef<THREE.Group, Props>(function Airliner({ spec, livery, lights = {}, parts = null, gearDown = true, damage = 0, ...rest }, ref) {
  const { x0, x1, r, cy } = spec
  const L = x1 - x0
  const radiusAt = (x: number) => {
    if (x > x1 - spec.nose) {
      const u = (x - (x1 - spec.nose)) / spec.nose
      return r * Math.sqrt(Math.max(0, 1 - u ** 2.1)) + 0.04
    }
    if (x < x0 + spec.tail) {
      const u = (x - x0) / spec.tail
      return spec.tailR + (r - spec.tailR) * Math.sin((u * Math.PI) / 2) ** 1.1
    }
    return r
  }

  const geo = useMemo(() => {
    const section = (xa: number, xb: number) => {
      const pts: THREE.Vector2[] = []
      const n = Math.max(4, Math.ceil((xb - xa) / 0.4))
      for (let i = 0; i <= n; i++) {
        const x = xa + ((xb - xa) * i) / n
        pts.push(new THREE.Vector2(radiusAt(x), x))
      }
      const g = new THREE.LatheGeometry(pts, 40)
      g.rotateZ(-Math.PI / 2)
      const pos = g.attributes.position as THREE.BufferAttribute
      const uv = g.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i)
        const k = Math.max(0, (x0 + spec.tail - x) / spec.tail)
        pos.setY(i, pos.getY(i) + spec.tailUp * k * k)
        uv.setY(i, (x - x0) / L)
      }
      g.computeVertexNormals()
      return g
    }
    const [ca, cb] = spec.cuts
    const w = spec.wing
    const wing = new THREE.ExtrudeGeometry(trapezoid(w.x, w.root, w.tip, w.semi, w.sweep), {
      depth: w.t,
      bevelEnabled: true,
      bevelThickness: w.t * 0.4,
      bevelSize: 0.15,
      bevelSegments: 2,
    })
    const h = spec.hstab
    const hs = new THREE.ExtrudeGeometry(trapezoid(h.x, h.root, h.tip, h.semi, h.sweep), { depth: 0.22, bevelEnabled: false })
    const f = spec.fin
    const fin = new THREE.ExtrudeGeometry(trapezoid(f.x, f.root, f.tip, f.h, f.sweep), { depth: 0.45, bevelEnabled: false })
    return { nose: section(ca, x1), mid: section(cb, ca), aft: section(x0, cb), wing, hs, fin }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec])

  const mats = useMemo(() => {
    const { body: map, glow } = liveryCanvases(spec, livery)
    const body = new THREE.MeshStandardMaterial({ map, roughness: 0.4, metalness: 0.2, emissiveMap: glow, emissive: new THREE.Color('#ffcf8a'), emissiveIntensity: 0 })
    const wing = new THREE.MeshStandardMaterial({ color: livery.wing, roughness: 0.45, metalness: 0.45 })
    const engine = new THREE.MeshStandardMaterial({ color: '#c9ced4', roughness: 0.35, metalness: 0.55 })
    const dark = new THREE.MeshStandardMaterial({ color: '#15191f', roughness: 0.6 })
    const finM = new THREE.MeshStandardMaterial({ color: livery.tail, roughness: 0.45, metalness: 0.1 })
    const decal = (t: THREE.Texture) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const title = decal(textCanvas(livery.title, livery.titleColor, livery.titleFont))
    const tailArt = new THREE.MeshStandardMaterial({ map: tailCanvas(spec, livery), transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 })
    const red = new THREE.MeshBasicMaterial({ color: '#ff2a1f', toneMapped: false })
    const green = new THREE.MeshBasicMaterial({ color: '#2bff6a', toneMapped: false })
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const beacon = new THREE.MeshBasicMaterial({ color: '#ff2a1f', toneMapped: false, transparent: true })
    const strobe = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, transparent: true })
    // iniş ışığı huzmesi: uca yakın parlak, uzağa doğru sönen (alphaMap, koninin v ekseni boyunca)
    const gc = document.createElement('canvas')
    gc.width = 4
    gc.height = 64
    const gg = gc.getContext('2d')!
    const grad = gg.createLinearGradient(0, 0, 0, 64)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(0.35, '#555')
    grad.addColorStop(1, '#000')
    gg.fillStyle = grad
    gg.fillRect(0, 0, 4, 64)
    const beam = new THREE.MeshBasicMaterial({
      color: '#fff6d6',
      transparent: true,
      opacity: 0.18,
      alphaMap: new THREE.CanvasTexture(gc),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      toneMapped: false,
    })
    return { body, wing, engine, dark, finM, title, tailArt, red, green, white, beacon, strobe, beam }
  }, [spec, livery])

  useEffect(() => {
    mats.body.emissiveIntensity = lights.cabin ? 1.6 : 0
    const k = 1 - 0.75 * damage
    mats.body.color.setScalar(k)
    mats.wing.color.set(livery.wing).multiplyScalar(k)
    mats.engine.color.set('#c9ced4').multiplyScalar(k)
    mats.finM.color.set(livery.tail).multiplyScalar(k)
    mats.tailArt.color.setScalar(k)
    mats.title.opacity = 1 - damage * 0.8
  }, [lights.cabin, damage, mats, livery])

  const flash = useRef(0)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // beacon ≈ 1 Hz, strobe çift çakar
    mats.beacon.opacity = lights.beacon ? (t % 1.1 < 0.12 ? 1 : 0.05) : 0
    const s = t % 1.3
    mats.strobe.opacity = lights.strobe ? (s < 0.05 || (s > 0.16 && s < 0.2) ? 1 : 0) : 0
    flash.current = t
  })

  const pose = (p?: Pose): Pick<ThreeElements['group'], 'position' | 'rotation'> => (p ? { position: [p[0], p[1], p[2]], rotation: [p[3], p[4], p[5]] } : {})
  const w = spec.wing
  const wingTipX = w.x - w.sweep - w.tip * 0.5
  const tipY = cy + w.y + Math.sin(w.dihedral) * w.semi
  const titleY = cy + r * 0.55
  const titleZ = r * Math.cos(Math.asin(0.55)) + 0.05
  const titleX = x1 - spec.nose - L * 0.12
  const titleW = Math.min(L * 0.32, 13)

  const engines = spec.engines.flatMap((e) =>
    (e.z === 0 ? [0] : [1, -1]).map((s) => (
      <group key={`${e.x}${e.z}${s}`} position={[e.x, e.y, s * e.z]}>
        <mesh material={mats.engine} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <cylinderGeometry args={[e.r, e.r * 0.82, e.len, 24]} />
        </mesh>
        <mesh material={mats.dark} position={[e.len / 2 + 0.01, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[e.r * 0.86, 24]} />
        </mesh>
        <mesh material={mats.engine} position={[e.len / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[e.r * 0.93, e.r * 0.1, 8, 28]} />
        </mesh>
        <mesh material={mats.dark} position={[-e.len / 2 - 0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[e.r * 0.6, 1.1, 16]} />
        </mesh>
        {e.pylon > 0 && (
          <mesh material={mats.wing} position={[-e.len * 0.1, e.r + e.pylon / 2 - 0.1, 0]}>
            <boxGeometry args={[e.len * 0.7, e.pylon, 0.3]} />
          </mesh>
        )}
      </group>
    )),
  )

  const wingHalf = (s: 1 | -1, p?: Pose) => (
    <group {...pose(p)}>
      <group position={[0, cy + w.y, 0]} rotation={[s * w.dihedral, 0, 0]} scale={[1, 1, s === 1 ? 1 : -1]}>
        <mesh geometry={geo.wing} material={mats.wing} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow />
      </group>
      {/* seyrüsefer ışıkları: s=1 sol kanat (−z) kırmızı, s=−1 sağ kanat (+z) yeşil */}
      {lights.nav && <mesh material={s === 1 ? mats.red : mats.green} position={[wingTipX, tipY, -s * (w.semi + 0.1)]}>
        <sphereGeometry args={[0.18, 8, 8]} />
      </mesh>}
      <mesh material={mats.strobe} position={[wingTipX - 0.3, tipY, -s * (w.semi + 0.15)]}>
        <sphereGeometry args={[0.32, 8, 8]} />
      </mesh>
    </group>
  )

  return (
    <group ref={ref} {...rest}>
      {/* burun parçası */}
      <group {...pose(parts?.nose)}>
        <mesh geometry={geo.nose} material={mats.body} position={[0, cy, 0]} castShadow />
        {[1, -1].map((s) => (
          <mesh key={s} material={mats.title} position={[titleX, titleY, s * titleZ]} rotation={[s * -0.3, s === 1 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[titleW, titleW * 0.19]} />
          </mesh>
        ))}
        {gearDown && (
          <mesh material={mats.dark} position={[spec.gear.nose, (cy - r) / 2, 0]}>
            <cylinderGeometry args={[0.12, 0.12, cy - r, 8]} />
          </mesh>
        )}
        {lights.landing && (
          <group position={[x1 - spec.nose * 1.4, cy - r * 0.7, 0]}>
            <mesh material={mats.white}>
              <sphereGeometry args={[0.3, 10, 10]} />
            </mesh>
            <mesh material={mats.beam} position={[45, -4, 0]} rotation={[0, 0, Math.PI / 2 + 0.06]}>
              <coneGeometry args={[7, 90, 24, 1, true]} />
            </mesh>
          </group>
        )}
      </group>
      {/* orta gövde + kanatlar + motorlar */}
      <group {...pose(parts?.mid)}>
        <mesh geometry={geo.mid} material={mats.body} position={[0, cy, 0]} castShadow />
        <mesh material={mats.wing} position={[w.x - w.root * 0.55, cy + w.y - 0.2, 0]} scale={[w.root * 0.6, r * 0.45, r * 0.95]}>
          <sphereGeometry args={[1, 20, 10]} />
        </mesh>
        {engines}
        {gearDown &&
          spec.gear.main.map(([gx, gz]) => (
            <group key={`${gx}${gz}`} position={[gx, 0, gz]}>
              <mesh material={mats.dark} position={[0, (cy - r) / 2 + 0.3, 0]}>
                <cylinderGeometry args={[0.14, 0.14, cy - r, 8]} />
              </mesh>
              <mesh material={mats.dark} position={[0, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.55, 0.55, 0.9, 14]} />
              </mesh>
            </group>
          ))}
        <mesh material={mats.beacon} position={[w.x - w.root * 0.3, cy - r - 0.1, 0]}>
          <sphereGeometry args={[0.22, 8, 8]} />
        </mesh>
      </group>
      {wingHalf(1, parts?.wingL)}
      {wingHalf(-1, parts?.wingR)}
      {/* kuyruk parçası */}
      <group {...pose(parts?.aft)}>
        <mesh geometry={geo.aft} material={mats.body} position={[0, cy, 0]} castShadow />
        <mesh geometry={geo.hs} material={mats.wing} position={[0, cy + spec.hstab.y, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow />
        <mesh geometry={geo.hs} material={mats.wing} position={[0, cy + spec.hstab.y, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, -1, 1]} castShadow />
        <group position={[0, cy + spec.fin.y, 0]}>
          <mesh geometry={geo.fin} material={mats.finM} position={[0, 0, -0.225]} castShadow />
          {[1, -1].map((s) => (
            <mesh key={s} material={mats.tailArt} position={[spec.fin.x - spec.fin.root / 2, spec.fin.h / 2, s * 0.24]} rotation={[0, s === 1 ? 0 : Math.PI, 0]} scale={[s, 1, 1]}>
              <planeGeometry args={[spec.fin.root, spec.fin.h]} />
            </mesh>
          ))}
          <mesh material={mats.beacon} position={[spec.fin.x - spec.fin.sweep - spec.fin.tip / 2, spec.fin.h + 0.15, 0]}>
            <sphereGeometry args={[0.2, 8, 8]} />
          </mesh>
        </group>
        {spec.tailEngine && (
          <group>
            {/* S-kanal girişi gövde üstünde, egzoz kuyruk ucunda */}
            <mesh material={mats.engine} position={[spec.tailEngine.x, cy + r + spec.tailEngine.r * 0.55, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
              <cylinderGeometry args={[spec.tailEngine.r, spec.tailEngine.r * 1.05, spec.tailEngine.len, 24]} />
            </mesh>
            <mesh material={mats.dark} position={[spec.tailEngine.x + spec.tailEngine.len / 2 + 0.01, cy + r + spec.tailEngine.r * 0.55, 0]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[spec.tailEngine.r * 0.85, 24]} />
            </mesh>
            <mesh material={mats.engine} position={[x0 + 0.6, cy + spec.tailUp + 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[spec.tailR + 0.35, spec.tailR + 0.5, 2.2, 20]} />
            </mesh>
          </group>
        )}
        {lights.nav && (
          <mesh material={mats.white} position={[x0 - 0.1, cy + spec.tailUp, 0]}>
            <sphereGeometry args={[0.16, 8, 8]} />
          </mesh>
        )}
      </group>
    </group>
  )
})

export default Airliner

/* ---------------- tipler ---------------- */

/** Lockheed L-1011-1 TriStar: boy ≈ 54,2 m · açıklık ≈ 47,3 m · gövde çapı ≈ 6 m */
export const L1011: AirlinerSpec = {
  x1: 30,
  x0: -24.2,
  r: 2.98,
  cy: 4.6,
  nose: 7,
  tail: 13,
  tailR: 0.55,
  tailUp: 1.6,
  wing: { x: 7.5, root: 10.4, tip: 2.6, semi: 23.6, sweep: 15.5, y: -1.9, dihedral: 0.1, t: 0.45 },
  hstab: { x: -15.8, root: 6.2, tip: 2.0, semi: 10.3, sweep: 6.5, y: 0.6 },
  fin: { x: -14.2, root: 9.2, tip: 3.4, h: 7.9, sweep: 7.4, y: 3.9 },
  engines: [{ x: 6.4, z: 9.6, y: 2.0, r: 1.25, len: 5.6, pylon: 1.0 }],
  tailEngine: { x: -12.6, r: 1.15, len: 4.2 },
  gear: { nose: 22.5, main: [[0, 4.6], [0, -4.6]] },
  windows: { from: -15, to: 23.5, pitch: 0.55 },
  cuts: [12, -9],
}

/** McDonnell Douglas DC-8-61: boy ≈ 57,1 m · açıklık ≈ 43,4 m · gövde çapı ≈ 3,7 m */
export const DC8_61: AirlinerSpec = {
  x1: 33,
  x0: -24.1,
  r: 1.87,
  cy: 3.5,
  nose: 4.8,
  tail: 10,
  tailR: 0.4,
  tailUp: 1.0,
  wing: { x: 6.0, root: 9.6, tip: 2.4, semi: 21.7, sweep: 12.8, y: -1.25, dihedral: 0.11, t: 0.4 },
  hstab: { x: -15.5, root: 5.0, tip: 1.6, semi: 9.0, sweep: 5.2, y: 0.4 },
  fin: { x: -14.2, root: 7.0, tip: 2.6, h: 6.8, sweep: 6.2, y: 1.6 },
  engines: [
    { x: 4.2, z: 7.4, y: 1.2, r: 0.82, len: 5.2, pylon: 1.0 },
    { x: -0.6, z: 13.9, y: 1.85, r: 0.82, len: 5.2, pylon: 0.9 },
  ],
  gear: { nose: 27.5, main: [[0, 3.2], [0, -3.2]] },
  windows: { from: -12, to: 28, pitch: 0.5 },
  cuts: [14, -6],
}

/** Boeing 737-200: boy ≈ 30,5 m · açıklık ≈ 28,4 m · gövde çapı ≈ 3,76 m */
export const B737_200: AirlinerSpec = {
  x1: 16.4,
  x0: -14.1,
  r: 1.88,
  cy: 2.95,
  nose: 4.2,
  tail: 7.6,
  tailR: 0.35,
  tailUp: 0.9,
  wing: { x: 4.4, root: 6.4, tip: 1.6, semi: 14.2, sweep: 7.8, y: -1.15, dihedral: 0.1, t: 0.32 },
  hstab: { x: -9.0, root: 3.9, tip: 1.3, semi: 6.4, sweep: 3.6, y: 0.5 },
  fin: { x: -6.9, root: 6.4, tip: 2.0, h: 6.2, sweep: 6.0, y: 1.6 },
  engines: [{ x: 3.9, z: 4.9, y: 1.45, r: 0.66, len: 4.6, pylon: 0 }],
  gear: { nose: 11.4, main: [[0, 2.6], [0, -2.6]] },
  windows: { from: -8.5, to: 12.4, pitch: 0.5 },
  cuts: [6.5, -4.5],
}

/** DC-9-30 (temsili): boy ≈ 36,4 m · açıklık ≈ 28,5 m · arka gövdede iki motor · T-kuyruk */
export const DC9_30: AirlinerSpec = {
  x1: 18.0,
  x0: -18.4,
  r: 1.67,
  cy: 3.0,
  nose: 4.0,
  tail: 7.2,
  tailR: 0.3,
  tailUp: 1.0,
  wing: { x: 2.0, root: 6.0, tip: 1.5, semi: 14.2, sweep: 6.5, y: -1.05, dihedral: 0.1, t: 0.3 },
  hstab: { x: -16.8, root: 3.4, tip: 1.6, semi: 5.8, sweep: 3.2, y: 6.5 },
  fin: { x: -12.2, root: 6.2, tip: 3.6, h: 5.0, sweep: 5.2, y: 1.5 },
  engines: [{ x: -9.8, z: 2.75, y: 3.65, r: 0.62, len: 4.4, pylon: 0 }],
  gear: { nose: 15.0, main: [[-1.2, 2.5], [-1.2, -2.5]] },
  windows: { from: -11, to: 14.5, pitch: 0.5 },
  cuts: [8, -8],
}

/* ---------------- boya şemaları (temsili) ---------------- */

export const EASTERN_LIVERY: AirlinerLivery = {
  top: '#f4f6f8',
  belly: '#b9c0c7',
  stripes: [
    { e0: -0.02, e1: 0.1, color: '#3e9ad6', rise: 1.0 },
    { e0: 0.1, e1: 0.2, color: '#0b3a8c', rise: 1.0 },
  ],
  windowE: 0.3,
  title: 'EASTERN',
  titleColor: '#0b3a8c',
  titleFont: '800 120px Inter Variable, Arial, sans-serif',
  reg: 'N310EA',
  tail: '#f4f6f8',
  tailArt: 'eastern',
  wing: '#bcc3ca',
}

export const UNITED_LIVERY: AirlinerLivery = {
  top: '#f4f6f8',
  belly: '#b9c0c7',
  stripes: [
    { e0: 0.04, e1: 0.1, color: '#1d3f8f' },
    { e0: 0.1, e1: 0.16, color: '#d71f26' },
    { e0: 0.16, e1: 0.21, color: '#f26b21' },
  ],
  windowE: 0.3,
  title: 'UNITED',
  titleColor: '#1d3f8f',
  titleFont: '800 120px Inter Variable, Arial, sans-serif',
  reg: 'N8082U',
  tail: '#f4f6f8',
  tailArt: 'united',
  wing: '#bcc3ca',
}

export const AIRFLORIDA_LIVERY: AirlinerLivery = {
  top: '#f4f6f8',
  belly: '#c3c9cf',
  stripes: [
    { e0: 0.05, e1: 0.13, color: '#2f9a55' },
    { e0: 0.13, e1: 0.21, color: '#1f4e9a' },
  ],
  windowE: 0.3,
  title: 'Air Florida',
  titleColor: '#1f4e9a',
  titleFont: 'italic 800 116px Inter Variable, Arial, sans-serif',
  reg: 'N62AF',
  tail: '#f4f6f8',
  tailArt: 'airflorida',
  wing: '#bcc3ca',
}

/** Önündeki uçak (New York Air DC-9) — boya şeması bilinmediği için yalın, temsili */
export const GENERIC_LIVERY: AirlinerLivery = {
  top: '#e9ecef',
  belly: '#b5bcc3',
  stripes: [{ e0: 0.06, e1: 0.12, color: '#8a2630' }],
  windowE: 0.3,
  title: '',
  titleColor: '#8a2630',
  titleFont: '800 100px Inter Variable, Arial, sans-serif',
  reg: '',
  tail: '#8a2630',
  tailArt: 'plain',
  wing: '#bcc3ca',
}
