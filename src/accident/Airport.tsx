import { Html } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { valueNoise } from '../lib/noise'
import { useStore } from '../store'
import { EXITS, RWY_LEN, RWY_W, TAXI_Z } from './paths'

/** Los Rodeos (GCXO) 1977 — pist 12/30, 3.400 × 45 m. Apron ve paralel taksi yolu
 *  pistin kuzey tarafında, eşik 12 yakınında (şematik yerleşim). */

const PX_PER_M = 1.4

function asphalt(g: CanvasRenderingContext2D, w: number, h: number, base: number, seed: number, grain = 1) {
  const img = g.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const n = valueNoise(x / 3, y / 3, seed) * 0.5 + valueNoise(x / 0.9, y / 0.9, seed + 1) * 0.3 + valueNoise(x / 40, y / 12, seed + 2) * 0.2
      const v = base + (n - 0.5) * 34 * grain
      const i = (y * w + x) * 4
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v + 2
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
}

function runwayTexture() {
  const L = Math.round(RWY_LEN * PX_PER_M) // ≈ 4760 px
  const W = 96
  const c = document.createElement('canvas')
  c.width = L
  c.height = W
  const g = c.getContext('2d')!
  asphalt(g, L, W, 74, 3)
  const m = (v: number) => v * PX_PER_M
  const wy = (v: number) => (v / RWY_W) * W // metre → piksel (genişlik)
  // döşeme şeritleri (boyuna derzler) ve yamalar
  g.fillStyle = 'rgba(30,30,32,0.18)'
  for (const y of [11.25, 22.5, 33.75]) g.fillRect(0, wy(y) - 0.5, L, 1)
  for (let i = 0; i < 40; i++) {
    const x = (Math.sin(i * 91.3) * 0.5 + 0.5) * L
    const y = (Math.sin(i * 37.1) * 0.5 + 0.5) * W
    g.fillStyle = `rgba(${i % 2 ? 40 : 95},${i % 2 ? 40 : 95},${i % 2 ? 42 : 98},0.22)`
    g.fillRect(x, y, m(20 + (i % 5) * 12), wy(3 + (i % 3) * 3))
  }
  // lastik izleri: iki uçtaki temas bölgeleri, orta hat çevresinde yoğun
  for (const [x0, x1] of [
    [m(150), m(900)],
    [L - m(900), L - m(150)],
  ]) {
    for (let k = 0; k < 900; k++) {
      const x = x0 + Math.random() * (x1 - x0)
      const off = (Math.random() - 0.5) * (Math.random() * 14)
      g.fillStyle = `rgba(12,12,14,${0.05 + Math.random() * 0.12})`
      g.fillRect(x, W / 2 + wy(off) - 3, m(4 + Math.random() * 18), 1.2 + Math.random() * 2.5)
    }
  }
  // orta hat bölgesinde hafif koyu iz
  const grd = g.createLinearGradient(0, 0, 0, W)
  grd.addColorStop(0.3, 'rgba(0,0,0,0)')
  grd.addColorStop(0.5, 'rgba(0,0,0,0.12)')
  grd.addColorStop(0.7, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, L, W)

  const paint = 'rgba(236,238,240,0.92)'
  g.fillStyle = paint
  // eşik çizgileri (her iki uç)
  for (const x0 of [m(6), L - m(6) - m(30)]) {
    for (let k = 0; k < 12; k++) {
      const y = 3 + k * 3.3 + (k >= 6 ? 0.6 : 0)
      g.fillRect(x0, wy(y), m(30), wy(1.8))
    }
  }
  // orta hat: 30 m çizgi, 20 m boşluk, 0,9 m genişlik
  for (let x = 120; x < RWY_LEN - 120; x += 50) g.fillRect(m(x), W / 2 - wy(0.45), m(30), wy(0.9))
  // nişan noktası işaretleri (her iki uçta 300 m)
  for (const x of [300, RWY_LEN - 300 - 45]) {
    g.fillRect(m(x), wy(RWY_W / 2 - 9 - 6), m(45), wy(6))
    g.fillRect(m(x), wy(RWY_W / 2 + 9), m(45), wy(6))
  }
  // temas bölgesi işaretleri
  for (const base of [150, RWY_LEN - 150]) {
    const dir = base < RWY_LEN / 2 ? 1 : -1
    for (const [dx, n] of [
      [0, 3],
      [300, 2],
      [450, 2],
      [600, 1],
      [750, 1],
    ] as const) {
      if (dx === 300) continue
      const x = base + dir * dx - (dir < 0 ? 22.5 : 0)
      for (let k = 0; k < n; k++) {
        g.fillRect(m(x), wy(RWY_W / 2 - 7 - k * 1.6 - 1.8), m(22.5), wy(1.2))
        g.fillRect(m(x), wy(RWY_W / 2 + 7 + k * 1.6), m(22.5), wy(1.2))
      }
    }
  }
  // yan şerit çizgileri
  g.fillRect(0, wy(1), L, wy(0.9))
  g.fillRect(0, W - wy(1) - wy(0.9), L, wy(0.9))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  t.generateMipmaps = true
  return t
}

function numberTexture(txt: string) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(236,238,240,0.92)'
  g.font = '700 300px "Arial Narrow", Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.save()
  g.scale(0.62, 1.4)
  g.fillText(txt, 128 / 0.62, 190 / 1.4)
  g.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function concreteTexture() {
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  asphalt(g, S, S, 150, 8, 0.6)
  // 5 m plakalar (512 px = 40 m)
  g.strokeStyle = 'rgba(90,90,90,0.28)'
  g.lineWidth = 1
  for (let k = 0; k <= 8; k++) {
    g.beginPath()
    g.moveTo(k * 64, 0)
    g.lineTo(k * 64, S)
    g.moveTo(0, k * 64)
    g.lineTo(S, k * 64)
    g.stroke()
  }
  // yağ lekeleri
  for (let i = 0; i < 5; i++) {
    const x = Math.random() * S
    const y = Math.random() * S
    const r = 6 + Math.random() * 26
    const grd = g.createRadialGradient(x, y, 0, x, y, r)
    grd.addColorStop(0, 'rgba(40,38,35,0.16)')
    grd.addColorStop(1, 'rgba(40,38,35,0)')
    g.fillStyle = grd
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

function taxiTexture() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = S
  c.height = 64
  const g = c.getContext('2d')!
  asphalt(g, S, 64, 82, 13)
  g.fillStyle = 'rgba(224,182,52,0.9)'
  g.fillRect(0, 31, S, 2.4) // sarı orta hat
  g.fillStyle = 'rgba(224,182,52,0.6)'
  g.fillRect(0, 2, S, 1.2)
  g.fillRect(0, 61, S, 1.2)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

function Strip({ a, b, w, mat, y = 0.04 }: { a: [number, number]; b: [number, number]; w: number; mat: THREE.Material; y?: number }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(len + w * 0.5, w)
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * ((len + w * 0.5) / 60))
    return g
  }, [len, w])
  return (
    <mesh geometry={geo} material={mat} position={[(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2]} rotation={[-Math.PI / 2, 0, ang]} receiveShadow />
  )
}

function Lights({ positions, color, size = 0.6 }: { positions: [number, number, number][]; color: string; size?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    positions.forEach((p, i) => ref.current!.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])))
    ref.current!.instanceMatrix.needsUpdate = true
  }, [positions])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, positions.length]}>
      <sphereGeometry args={[size, 8, 6]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </instancedMesh>
  )
}

function LightPosts({ positions }: { positions: [number, number, number][] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    positions.forEach((p, i) => ref.current!.setMatrixAt(i, m.makeTranslation(p[0], 0.2, p[2])))
    ref.current!.instanceMatrix.needsUpdate = true
  }, [positions])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, positions.length]}>
      <cylinderGeometry args={[0.12, 0.15, 0.4, 6]} />
      <meshStandardMaterial color="#d9c23a" />
    </instancedMesh>
  )
}

function signTexture(txt: string) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#121212'
  g.fillRect(0, 0, 256, 128)
  g.strokeStyle = '#f2c12e'
  g.lineWidth = 8
  g.strokeRect(10, 10, 236, 108)
  g.fillStyle = '#f2c12e'
  g.font = '800 72px Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(txt, 128, 68)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Sign({ x, z, text, rot = 0 }: { x: number; z: number; text: string; rot?: number }) {
  const tex = useMemo(() => signTexture(text), [text])
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[2.4, 1.2, 0.3]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, 1.1, s * 0.16]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[2.3, 1.1]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.2, 0.5, 0.2]} />
        <meshStandardMaterial color="#555" />
      </mesh>
    </group>
  )
}

function Terminal() {
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2b3a46', roughness: 0.15, metalness: 0.6 }), [])
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e4ded2', roughness: 0.85 }), [])
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5d5a55', roughness: 0.9 }), [])
  return (
    <group>
      {/* ana terminal binası */}
      <group position={[520, 0, -560]}>
        <mesh material={wall} position={[0, 6, 0]} castShadow receiveShadow>
          <boxGeometry args={[260, 12, 34]} />
        </mesh>
        <mesh material={glass} position={[0, 7.5, 17.1]}>
          <boxGeometry args={[250, 4.2, 0.3]} />
        </mesh>
        <mesh material={dark} position={[0, 12.4, 0]}>
          <boxGeometry args={[262, 0.8, 36]} />
        </mesh>
        {/* saçak */}
        <mesh material={wall} position={[0, 4.2, 20]} castShadow>
          <boxGeometry args={[220, 0.6, 7]} />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} material={dark} position={[-105 + i * 19, 2, 23]}>
            <boxGeometry args={[0.5, 4, 0.5]} />
          </mesh>
        ))}
        {/* yan bloklar */}
        <mesh material={wall} position={[-150, 4.5, -8]} castShadow receiveShadow>
          <boxGeometry args={[40, 9, 50]} />
        </mesh>
        <mesh material={wall} position={[150, 4.5, -8]} castShadow receiveShadow>
          <boxGeometry args={[40, 9, 50]} />
        </mesh>
      </group>
      {/* hangar */}
      <group position={[1000, 0, -520]}>
        <mesh position={[0, 9, 0]} castShadow receiveShadow>
          <boxGeometry args={[90, 18, 60]} />
          <meshStandardMaterial color="#b9bcbf" roughness={0.7} metalness={0.3} />
        </mesh>
        <mesh position={[0, 18, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[30, 30, 90, 24, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#a9adb1" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 8, 30.2]}>
          <planeGeometry args={[70, 15]} />
          <meshStandardMaterial color="#6d7378" roughness={0.6} metalness={0.5} />
        </mesh>
      </group>
      {/* kule */}
      <group position={[700, 0, -530]}>
        <mesh position={[0, 12, 0]} castShadow material={wall}>
          <boxGeometry args={[7, 24, 7]} />
        </mesh>
        <mesh position={[0, 24.3, 0]} material={dark}>
          <cylinderGeometry args={[6.2, 6.2, 0.6, 8]} />
        </mesh>
        <mesh position={[0, 26.6, 0]}>
          <cylinderGeometry args={[6, 5.4, 4, 8, 1, true]} />
          <meshStandardMaterial color="#1f2a33" roughness={0.05} metalness={0.8} transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 28.9, 0]} material={dark}>
          <cylinderGeometry args={[6.6, 6.6, 0.8, 8]} />
        </mesh>
        <mesh position={[0, 31, 0]} material={dark}>
          <cylinderGeometry args={[0.08, 0.08, 4, 4]} />
        </mesh>
      </group>
      {/* apron projektör direkleri */}
      {[250, 430, 830].map((x) => (
        <group key={x} position={[x, 0, -505]}>
          <mesh position={[0, 12, 0]} material={dark}>
            <cylinderGeometry args={[0.25, 0.35, 24, 6]} />
          </mesh>
          <mesh position={[0, 24, 0.8]} material={dark}>
            <boxGeometry args={[3, 1, 0.6]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export default function Airport() {
  const rwyTex = useMemo(runwayTexture, [])
  const n12 = useMemo(() => numberTexture('12'), [])
  const n30 = useMemo(() => numberTexture('30'), [])
  const concrete = useMemo(() => {
    const t = concreteTexture()
    t.repeat.set(16, 8)
    return t
  }, [])
  const taxiMat = useMemo(() => new THREE.MeshStandardMaterial({ map: taxiTexture(), roughness: 0.92 }), [])
  const shoulder = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7d7a72', roughness: 1 }), [])
  const cam = useStore((s) => s.cameraOverride ?? s.camera)
  const showLabels = cam === 'top' || cam === 'overview' || cam === 'c3'

  const edge = useMemo(() => {
    const p: [number, number, number][] = []
    for (let x = 0; x <= RWY_LEN; x += 60) p.push([x, 0.55, RWY_W / 2 + 1.5], [x, 0.55, -RWY_W / 2 - 1.5])
    return p
  }, [])
  const ends = useMemo(() => {
    const p: [number, number, number][] = []
    for (let z = -RWY_W / 2; z <= RWY_W / 2; z += 3.2) p.push([-3, 0.55, z], [RWY_LEN + 3, 0.55, z])
    return p
  }, [])
  const dead = useMemo(() => {
    const p: [number, number, number][] = []
    for (let x = 30; x < RWY_LEN; x += 15) p.push([x, 0.08, 0])
    return p
  }, [])
  const taxiEdge = useMemo(() => {
    const p: [number, number, number][] = []
    for (let x = 220; x <= 3320; x += 45) p.push([x, 0.45, TAXI_Z + 13], [x, 0.45, TAXI_Z - 13])
    return p
  }, [])

  return (
    <group>
      {/* pist omuzları */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RWY_LEN / 2, 0.03, 0]} receiveShadow material={shoulder}>
        <planeGeometry args={[RWY_LEN + 60, RWY_W + 15]} />
      </mesh>
      {/* pist 12/30 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RWY_LEN / 2, 0.06, 0]} receiveShadow>
        <planeGeometry args={[RWY_LEN, RWY_W]} />
        <meshStandardMaterial map={rwyTex} roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[66, 0.08, 0]}>
        <planeGeometry args={[9, 18]} />
        <meshBasicMaterial map={n12} transparent toneMapped={false} color="#d8dadc" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[RWY_LEN - 66, 0.08, 0]}>
        <planeGeometry args={[9, 18]} />
        <meshBasicMaterial map={n30} transparent toneMapped={false} color="#d8dadc" />
      </mesh>

      {/* paralel taksi yolu ve çıkışlar */}
      <Strip a={[220, TAXI_Z]} b={[3330, TAXI_Z]} w={23} mat={taxiMat} />
      <Strip a={[3330, TAXI_Z]} b={[3360, -28]} w={23} mat={taxiMat} />
      {EXITS.map((e) => {
        const tx = 'tx' in e && e.tx ? e.tx : e.x
        return <Strip key={e.id} a={[e.x, -RWY_W / 2 + 4]} b={[tx, TAXI_Z]} w={23} mat={taxiMat} y={0.045} />
      })}
      <Strip a={[300, -255]} b={[300, TAXI_Z]} w={30} mat={taxiMat} />

      {/* apron */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[520, 0.035, -385]} receiveShadow>
        <planeGeometry args={[640, 300]} />
        <meshStandardMaterial map={concrete} roughness={0.95} />
      </mesh>
      <Terminal />

      {/* çıkış tabelaları (pistin sol kenarı, doğuya giden uçağa göre) */}
      {EXITS.map((e) => (
        <Sign key={e.id} x={e.x + 30} z={-RWY_W / 2 - 22} text={e.id} />
      ))}

      {/* ışıklar */}
      <LightPosts positions={edge} />
      <Lights positions={edge} color="#fff2cf" size={0.45} />
      <Lights positions={ends} color="#ff4a3a" size={0.5} />
      <Lights positions={taxiEdge} color="#3d7bff" size={0.35} />
      {/* orta hat ışıkları — ARIZALI (yanmıyor) */}
      <Lights positions={dead} color="#232528" size={0.3} />

      {/* etiketler hiç sökülmez (drei Html söküm yarışı); yalnızca gizlenir */}
      <group>
          {EXITS.map((e) => (
            <Html key={e.id} position={[(e.x + ('tx' in e && e.tx ? e.tx : e.x)) / 2, 18, TAXI_Z / 2]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
              <div className={`exit-tag ${e.id === 'C-3' ? 'hl' : ''} ${showLabels ? '' : 'hidden'}`}>{e.id}</div>
            </Html>
          ))}
          <Html position={[60, 20, 45]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className={`exit-tag rwy ${showLabels ? '' : 'hidden'}`}>RWY 12</div>
          </Html>
          <Html position={[RWY_LEN - 60, 20, 45]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className={`exit-tag rwy ${showLabels ? '' : 'hidden'}`}>RWY 30</div>
          </Html>
          <Html position={[700, 42, -530]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className={`exit-tag twr ${showLabels ? '' : 'hidden'}`}>Kule</div>
          </Html>
      </group>
    </group>
  )
}
