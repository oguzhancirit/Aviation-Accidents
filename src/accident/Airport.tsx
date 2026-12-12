import { Html } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { EXITS, RWY_LEN, RWY_W, TAXI_Z } from './paths'

function runwayTexture() {
  // 1 px ≈ 1 m boyunca; şerit ve eşik işaretleri
  const L = 2048
  const W = 64
  const c = document.createElement('canvas')
  c.width = L
  c.height = W
  const g = c.getContext('2d')!
  g.fillStyle = '#3a3d40'
  g.fillRect(0, 0, L, W)
  // asfalt dokusu
  for (let i = 0; i < 9000; i++) {
    const v = 50 + Math.random() * 25
    g.fillStyle = `rgba(${v},${v},${v + 3},0.35)`
    g.fillRect(Math.random() * L, Math.random() * W, 1.5, 1.5)
  }
  // lastik izleri (iniş bölgeleri)
  g.fillStyle = 'rgba(20,20,22,0.45)'
  g.fillRect(L * 0.08, W * 0.35, L * 0.12, W * 0.3)
  g.fillRect(L * 0.8, W * 0.35, L * 0.12, W * 0.3)
  const sx = L / RWY_LEN
  g.fillStyle = '#e9ecef'
  // eşik çizgileri
  for (const x0 of [6, RWY_LEN - 36]) {
    for (let k = 0; k < 8; k++) {
      const y = 4 + k * 3.6 + (k >= 4 ? 7 : 0)
      g.fillRect(x0 * sx, (y / RWY_W) * W, 30 * sx, (1.8 / RWY_W) * W)
    }
  }
  // orta hat boyası (30 m çizgi, 20 m boşluk)
  for (let x = 100; x < RWY_LEN - 100; x += 50) g.fillRect(x * sx, W / 2 - 0.6, 30 * sx, 1.2)
  // kenar çizgileri
  g.fillRect(0, 1, L, 1)
  g.fillRect(0, W - 2, L, 1)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

function numberTexture(txt: string) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#e9ecef'
  g.font = '800 170px Inter Variable, Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(txt, 128, 140)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Strip({ a, b, w, color, y = 0.04, line }: { a: [number, number]; b: [number, number]; w: number; color: string; y?: number; line?: string }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
  return (
    <group position={[(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2]} rotation={[0, ang, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[len + w * 0.6, w]} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      {line && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <planeGeometry args={[len + w * 0.3, 0.5]} />
          <meshBasicMaterial color={line} />
        </mesh>
      )}
    </group>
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
      <sphereGeometry args={[size, 8, 8]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </instancedMesh>
  )
}

function Hills() {
  // Los Rodeos platosu: KD'de Anaga dağları, GB'de Teide yönüne yükselen arazi (şematik)
  const hills = useMemo(
    () => [
      [5200, -2600, 2600, 520, '#55604a'],
      [6800, 600, 3000, 700, '#4f5a45'],
      [-2400, -3800, 3800, 900, '#5d6551'],
      [-3400, 1800, 3200, 640, '#58624b'],
      [1500, 4200, 3600, 420, '#5f6a50'],
      [2200, -5600, 3800, 760, '#556049'],
    ] as const,
    [],
  )
  return (
    <group>
      {hills.map(([x, z, r, h, c], i) => (
        <mesh key={i} position={[x, -h * 0.15, z]} scale={[r, h, r * 0.8]}>
          <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={c} roughness={1} flatShading={false} />
        </mesh>
      ))}
    </group>
  )
}

export default function Airport({ showLabels = true }: { showLabels?: boolean }) {
  const rwyTex = useMemo(runwayTexture, [])
  const n12 = useMemo(() => numberTexture('12'), [])
  const n30 = useMemo(() => numberTexture('30'), [])

  const edge = useMemo(() => {
    const p: [number, number, number][] = []
    for (let x = 0; x <= RWY_LEN; x += 60) {
      p.push([x, 0.5, RWY_W / 2 + 1.5], [x, 0.5, -RWY_W / 2 - 1.5])
    }
    return p
  }, [])
  const ends = useMemo(() => {
    const p: [number, number, number][] = []
    for (let z = -RWY_W / 2; z <= RWY_W / 2; z += 4) p.push([-2, 0.5, z], [RWY_LEN + 2, 0.5, z])
    return p
  }, [])
  const dead = useMemo(() => {
    const p: [number, number, number][] = []
    for (let x = 30; x < RWY_LEN; x += 30) p.push([x, 0.06, 0])
    return p
  }, [])

  return (
    <group>
      {/* zemin */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1700, 0, -400]} receiveShadow>
        <planeGeometry args={[24000, 18000]} />
        <meshStandardMaterial color="#6a7458" roughness={1} />
      </mesh>
      {/* pist şeridi (çim) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1700, 0.01, -40]} receiveShadow>
        <planeGeometry args={[3700, 360]} />
        <meshStandardMaterial color="#73805f" roughness={1} />
      </mesh>
      <Hills />

      {/* pist 12/30 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RWY_LEN / 2, 0.05, 0]} receiveShadow>
        <planeGeometry args={[RWY_LEN, RWY_W]} />
        <meshStandardMaterial map={rwyTex} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[60, 0.07, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshBasicMaterial map={n12} transparent />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[RWY_LEN - 60, 0.07, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshBasicMaterial map={n30} transparent />
      </mesh>

      {/* paralel taksi yolu ve çıkışlar */}
      <Strip a={[200, TAXI_Z]} b={[3330, TAXI_Z]} w={23} color="#4a4d50" line="#e0b83a" />
      <Strip a={[3330, TAXI_Z]} b={[3360, -30]} w={23} color="#4a4d50" line="#e0b83a" />
      {EXITS.map((e) => {
        const tx = 'tx' in e && e.tx ? e.tx : e.x
        return <Strip key={e.id} a={[e.x, -RWY_W / 2 + 2]} b={[tx, TAXI_Z]} w={23} color="#4a4d50" line="#e0b83a" y={0.045} />
      })}

      {/* apron ve terminal */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[520, 0.03, -370]} receiveShadow>
        <planeGeometry args={[640, 280]} />
        <meshStandardMaterial color="#8a8d8f" roughness={0.95} />
      </mesh>
      <Strip a={[300, -230]} b={[300, TAXI_Z]} w={30} color="#4a4d50" />
      <mesh position={[520, 7, -545]} castShadow receiveShadow>
        <boxGeometry args={[300, 14, 40]} />
        <meshStandardMaterial color="#d6d2c8" roughness={0.9} />
      </mesh>
      {/* kule */}
      <group position={[700, 0, -530]}>
        <mesh position={[0, 12, 0]} castShadow>
          <boxGeometry args={[8, 24, 8]} />
          <meshStandardMaterial color="#e2ded6" roughness={0.9} />
        </mesh>
        <mesh position={[0, 26.5, 0]}>
          <cylinderGeometry args={[6.5, 5.5, 5, 8]} />
          <meshStandardMaterial color="#26323d" metalness={0.5} roughness={0.2} />
        </mesh>
        <mesh position={[0, 29.5, 0]}>
          <cylinderGeometry args={[7, 7, 1, 8]} />
          <meshStandardMaterial color="#e2ded6" />
        </mesh>
      </group>

      {/* pist kenar ışıkları (yanıyor) */}
      <Lights positions={edge} color="#fff4d6" />
      <Lights positions={ends} color="#ff5040" size={0.7} />
      {/* orta hat ışıkları — ARIZALI (yanmıyor) */}
      <Lights positions={dead} color="#2a2c2f" size={0.35} />

      {showLabels && (
        <group>
          {EXITS.map((e) => (
            <Html key={e.id} position={[(e.x + ('tx' in e && e.tx ? e.tx : e.x)) / 2, 25, TAXI_Z / 2]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
              <div className={`exit-tag ${e.id === 'C-3' ? 'hl' : ''}`}>{e.id}</div>
            </Html>
          ))}
          <Html position={[60, 30, 50]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className="exit-tag rwy">RWY 12</div>
          </Html>
          <Html position={[RWY_LEN - 60, 30, 50]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className="exit-tag rwy">RWY 30</div>
          </Html>
          <Html position={[700, 45, -530]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className="exit-tag twr">Kule (TWR)</div>
          </Html>
          <Html position={[520, 25, -400]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className="exit-tag">Apron</div>
          </Html>
        </group>
      )}
    </group>
  )
}
