import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { fbm, mulberry } from '../../lib/noise'
import { useStore } from '../../store'
import Airliner, { AIRFLORIDA_LIVERY, B737_200, DC9_30, GENERIC_LIVERY } from '../Airliner'
import type { Label3D } from '../labels'
import { Forest, acQuat } from '../night'
import SceneShell, { Burst, DebrisField, softTexture, type FollowCam, type StaticCam } from '../SceneShell'
import { BRIDGE, END, IMPACT, IMPACT_X, LIFTOFF, RWY_LEN, TAXI_Z, WRECK, dc9State, palmParts, palmState } from './path'

const SNOW = '#e4e8ec'

/* ---------- su: koyu Potomac, üzerinde buz kütleleri ---------- */
function iceTexture() {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const img = g.createImageData(S, S)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const n = fbm((x / S) * 9, (y / S) * 9, 5, 31)
      const crack = Math.abs(fbm((x / S) * 22, (y / S) * 22, 3, 5) - 0.5)
      // buz kütleleri: yumuşak kenar, çatlaklarda koyu su
      const ice = Math.min(1, Math.max(0, (n - 0.44) / 0.06)) * Math.min(1, crack / 0.035)
      const grain = fbm((x / S) * 80, (y / S) * 80, 2, 9)
      const i = (y * S + x) * 4
      const w = 62 + n * 22 // su: koyu gri-yeşil
      const v = 178 + grain * 60 // buz: kirli beyaz
      img.data[i] = w * 0.86 + (v * 0.95 - w * 0.86) * ice
      img.data[i + 1] = w * 0.95 + (v * 0.98 - w * 0.95) * ice
      img.data[i + 2] = w + (v - w) * ice
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(10, 10)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const RIVER: [number, number][] = [
  [-4000, 600],
  [2300, 520],
  [2420, -380],
  [4300, -420],
  [5600, 300],
  [6600, 1500],
  [6600, 2100],
  [-4000, 2100],
]

function Land() {
  const iceMap = useMemo(iceTexture, [])
  const river = useMemo(() => {
    // şekil (x, z) → düzlem (x, -y) sonra -90° x döndürme ile (x, 0, z)
    const s = new THREE.Shape(RIVER.map(([x, z]) => new THREE.Vector2(x, -z)))
    const g = new THREE.ShapeGeometry(s)
    const uv = g.attributes.uv as THREE.BufferAttribute
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 1000, pos.getY(i) / 1000)
    return g
  }, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2000, 0, 0]} receiveShadow>
        <planeGeometry args={[40000, 40000]} />
        <meshStandardMaterial color={SNOW} roughness={0.95} />
      </mesh>
      <mesh geometry={river} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]}>
        <meshStandardMaterial map={iceMap} roughness={0.5} metalness={0.1} />
      </mesh>
    </group>
  )
}

/* ---------- havalimanı: pist 36, paralel taksi yolu, terminal ---------- */
function Airport() {
  const lights = useMemo(() => {
    const a: number[] = []
    for (let x = 0; x <= RWY_LEN; x += 60) a.push(x, 0.7, -23, x, 0.7, 23)
    return new THREE.Float32BufferAttribute(a, 3)
  }, [])
  const blue = useMemo(() => {
    const a: number[] = []
    for (let x = -60; x <= 700; x += 45) a.push(x, 0.6, TAXI_Z - 12, x, 0.6, TAXI_Z + 12)
    return new THREE.Float32BufferAttribute(a, 3)
  }, [])
  return (
    <group>
      {/* pist: ortası sürülmüş (koyu), kenarları karlı */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RWY_LEN / 2, 0.35, 0]}>
        <planeGeometry args={[RWY_LEN, 46]} />
        <meshStandardMaterial color="#5c6166" roughness={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RWY_LEN / 2, 0.38, 0]}>
        <planeGeometry args={[RWY_LEN, 22]} />
        <meshStandardMaterial color="#3f4448" roughness={0.45} metalness={0.05} />
      </mesh>
      {/* orta hat çizgileri: kokpitten pist yönünü seçilir kılmak için (görünürlük artırıldı, temsili) */}
      {Array.from({ length: Math.floor((RWY_LEN - 80) / 60) }, (_, i) => (
        <mesh key={'cl' + i} rotation={[-Math.PI / 2, 0, 0]} position={[70 + i * 60, 0.41, 0]}>
          <planeGeometry args={[36, 0.9]} />
          <meshStandardMaterial color="#e4e8ea" roughness={0.6} emissive="#7d8388" emissiveIntensity={0.35} />
        </mesh>
      ))}
      {/* eşik çizgileri */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[18, 0.42, -18 + i * 5.2]}>
          <planeGeometry args={[30, 1.8]} />
          <meshStandardMaterial color="#d9dde0" roughness={0.6} />
        </mesh>
      ))}
      {/* taksi yolu ve bağlantı */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[300, 0.33, TAXI_Z]}>
        <planeGeometry args={[900, 23]} />
        <meshStandardMaterial color="#62676c" roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -0.35]} position={[-45, 0.33, -95]}>
        <planeGeometry args={[30, 200]} />
        <meshStandardMaterial color="#62676c" roughness={0.7} />
      </mesh>
      <points>
        <bufferGeometry attributes={{ position: lights }} />
        <pointsMaterial size={4.5} sizeAttenuation={false} color="#fff4d8" toneMapped={false} />
      </points>
      <points>
        <bufferGeometry attributes={{ position: blue }} />
        <pointsMaterial size={2.6} sizeAttenuation={false} color="#5d8cff" toneMapped={false} />
      </points>
      {/* terminal ve kule (şematik) */}
      <mesh position={[700, 9, -720]}>
        <boxGeometry args={[520, 18, 90]} />
        <meshStandardMaterial color="#8f969c" roughness={0.9} />
      </mesh>
      <mesh position={[700, 18.4, -720]}>
        <boxGeometry args={[524, 0.8, 94]} />
        <meshStandardMaterial color={SNOW} roughness={1} />
      </mesh>
      <mesh position={[420, 24, -660]}>
        <cylinderGeometry args={[4, 5, 48, 12]} />
        <meshStandardMaterial color="#9aa1a7" />
      </mesh>
      <mesh position={[420, 50, -660]}>
        <cylinderGeometry args={[8, 7, 6, 12]} />
        <meshStandardMaterial color="#2c3238" emissive="#5a6a7a" emissiveIntensity={0.4} />
      </mesh>
    </group>
  )
}

/* ---------- 14th Street köprüsü: iki tabliye, ayaklar, trafik ---------- */
const [[bx0, bz0], [bx1, bz1]] = BRIDGE
const BLEN = Math.hypot(bx1 - bx0, bz1 - bz0)
const BANG = Math.atan2(-(bz1 - bz0), bx1 - bx0)
const DECK_Y = 12
const SPANS = [-22, 22]

function Bridge() {
  const cars = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.Points>(null)
  const N = 260
  const data = useMemo(() => {
    const rnd = mulberry(90)
    return Array.from({ length: N }, (_, i) => ({
      span: i % 2,
      lane: (i >> 1) % 2,
      s0: rnd() * BLEN,
      v: (rnd() * 0.6 + 0.7) * (i % 2 ? -3 : 3),
      col: new THREE.Color().setHSL(rnd(), 0.25 + rnd() * 0.3, 0.2 + rnd() * 0.4),
    }))
  }, [])
  const headPos = useMemo(() => new Float32Array(N * 3), [])
  useEffect(() => {
    const m = cars.current
    if (!m) return
    data.forEach((d, i) => m.setColorAt(i, d.col))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [data])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    const t = Math.min(useStore.getState().simT, IMPACT)
    const m = cars.current
    if (!m) return
    const dir = new THREE.Vector3(Math.cos(BANG), 0, -Math.sin(BANG))
    const side = new THREE.Vector3(-dir.z, 0, dir.x)
    data.forEach((d, i) => {
      const s = (((d.s0 + d.v * t) % BLEN) + BLEN) % BLEN
      const off = SPANS[d.span] + (d.lane ? 4 : -4)
      o.position.set(bx0, DECK_Y + 1.6, bz0).addScaledVector(dir, s).addScaledVector(side, off)
      o.rotation.set(0, BANG + (d.v < 0 ? Math.PI : 0), 0)
      // çarpma noktasının yakınındaki araçlar savrulur
      const hit = useStore.getState().simT > IMPACT && Math.abs(o.position.x - IMPACT_X) < 50 && d.span === 0
      if (hit) o.position.y = -50
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      headPos.set([o.position.x + Math.cos(o.rotation.y) * 2.6, o.position.y, o.position.z - Math.sin(o.rotation.y) * 2.6], i * 3)
    })
    m.instanceMatrix.needsUpdate = true
    if (heads.current) (heads.current.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
  })
  const piers = useMemo(() => {
    const p: [number, number][] = []
    for (let s = 40; s < BLEN; s += 70) for (const off of SPANS) p.push([s, off])
    return p
  }, [])
  return (
    <group>
      <group position={[bx0, 0, bz0]} rotation={[0, BANG, 0]}>
        {SPANS.map((off) => (
          <group key={off}>
            <mesh position={[BLEN / 2, DECK_Y, off]}>
              <boxGeometry args={[BLEN, 1.6, 20]} />
              <meshStandardMaterial color="#7b8186" roughness={0.9} />
            </mesh>
            <mesh position={[BLEN / 2, DECK_Y + 0.85, off]}>
              <boxGeometry args={[BLEN, 0.1, 19]} />
              <meshStandardMaterial color="#c9cdd1" roughness={1} />
            </mesh>
            {[-10, 10].map((r) => (
              <mesh key={r} position={[BLEN / 2, DECK_Y + 1.4, off + r]}>
                <boxGeometry args={[BLEN, 1.0, 0.4]} />
                <meshStandardMaterial color="#9aa0a5" />
              </mesh>
            ))}
          </group>
        ))}
        {piers.map(([s, off], i) => (
          <mesh key={i} position={[s, DECK_Y / 2, off]}>
            <boxGeometry args={[3, DECK_Y, 14]} />
            <meshStandardMaterial color="#6d7378" roughness={1} />
          </mesh>
        ))}
      </group>
      <instancedMesh ref={cars} args={[undefined, undefined, N]} frustumCulled={false}>
        <boxGeometry args={[4.6, 1.5, 1.9]} />
        <meshStandardMaterial roughness={0.5} metalness={0.3} />
      </instancedMesh>
      <points ref={heads} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[headPos, 3]} />
        </bufferGeometry>
        <pointsMaterial size={3} sizeAttenuation={false} color="#fff2d0" toneMapped={false} />
      </points>
    </group>
  )
}

/* ---------- yoğun kar yağışı: kamerayı izleyen parçacık kutusu ---------- */
function Snowfall() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } },
        vertexShader: `uniform float uTime; uniform vec3 uCam; attribute float aSeed;
          void main(){
            vec3 b = vec3(160.0, 90.0, 160.0);
            vec3 p = position;
            p.y -= uTime * (2.2 + aSeed * 1.2);
            p.x += uTime * 3.0 + sin(uTime * 0.7 + aSeed * 30.0) * 1.5;
            p.z += uTime * 1.2;
            p = mod(p - uCam + b, 2.0 * b) - b + uCam;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(140.0 / -mv.z, 1.0, 5.0);
          }`,
        fragmentShader: `void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(c)); gl_FragColor = vec4(vec3(0.95), a * 0.85); }`,
      }),
    [],
  )
  const geo = useMemo(() => {
    const n = 14000
    const rnd = mulberry(5)
    const p = new Float32Array(n * 3)
    const s = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      p.set([(rnd() * 2 - 1) * 160, (rnd() * 2 - 1) * 90, (rnd() * 2 - 1) * 160], i * 3)
      s[i] = rnd()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1))
    return g
  }, [])
  useFrame(({ camera, clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uCam.value.copy(camera.position)
  })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}

/* ---------- uçaklar ---------- */
function Palm90() {
  const g = useRef<THREE.Group>(null)
  const lastKey = useRef(-2)
  const [parts, setParts] = useState<ReturnType<typeof palmParts>>(null)
  useFrame(() => {
    const st = useStore.getState()
    const t = st.simT
    const s = palmState(t)
    if (g.current) {
      g.current.visible = (st.cameraOverride ?? st.camera) !== 'cockpit'
      g.current.position.set(s.x, s.y, s.z)
      acQuat(s.yaw, s.pitch, s.roll, g.current.quaternion)
    }
    const key = t >= IMPACT ? Math.round(Math.min(1, (t - IMPACT) / 3) * 15) + Math.floor((t - IMPACT) / 3) : -1
    if (key !== lastKey.current) {
      lastKey.current = key
      setParts(palmParts(t))
    }
  })
  const t = useStore((s) => Math.floor(s.simT))
  const crashed = t >= IMPACT
  return (
    <group ref={g}>
      <Airliner
        spec={B737_200}
        livery={AIRFLORIDA_LIVERY}
        lights={{ nav: !crashed, beacon: !crashed, strobe: t > LIFTOFF - 50 && !crashed, cabin: !crashed, landing: t > LIFTOFF - 50 && !crashed }}
        parts={parts}
        damage={crashed ? 0.5 : 0}
        gearDown={t < LIFTOFF + 6 || crashed}
      />
      {/* gövde ve kanat üstünde kar (yaklaşık) */}
      {!crashed && (
        <mesh position={[0, B737_200.cy + B737_200.r * 0.93, 0]} scale={[14, 0.12, 1.1]}>
          <sphereGeometry args={[1, 16, 6]} />
          <meshStandardMaterial color="#f2f4f6" roughness={1} />
        </mesh>
      )}
    </group>
  )
}

function Dc9() {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    const s = dc9State(useStore.getState().simT)
    if (!g.current) return
    g.current.visible = !s.gone
    g.current.position.set(s.x, s.y, s.z)
    acQuat(s.yaw, s.pitch, 0, g.current.quaternion)
  })
  return (
    <group ref={g}>
      <Airliner spec={DC9_30} livery={GENERIC_LIVERY} lights={{ nav: true, beacon: true, strobe: false, cabin: true }} gearDown />
    </group>
  )
}

/* ---------- kameralar ---------- */
const STATICS: Record<string, StaticCam> = {
  tower: { pos: [340, 40, -470], target: [90, 4, -140], fov: 40 },
  bridge: { pos: [3810, 24, 180], target: [3500, 15, -20], fov: 55 },
  river: { pos: [3745, 12, -165], target: [WRECK[0], 2, WRECK[1]], fov: 50 },
}

const tmpQ = new THREE.Quaternion()
const off = new THREE.Vector3()
const fwd = (yaw: number) => new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
const FOLLOWS: Record<string, FollowCam> = {
  queue: (t) => {
    const p = palmState(Math.min(t, LIFTOFF))
    const d = dc9State(t)
    const f = fwd(p.yaw)
    const base = new THREE.Vector3(p.x, 0, p.z)
    const tgt = d.gone || t > LIFTOFF - 30 ? base.clone().addScaledVector(f, 120).setY(6) : new THREE.Vector3(d.x, 5, d.z)
    return { pos: base.addScaledVector(f, -34).add(new THREE.Vector3(0, 11, 0)).addScaledVector(new THREE.Vector3(-f.z, 0, f.x), 10), target: tgt, fov: 48 }
  },
  chase: (t) => {
    const s = palmState(Math.min(t, IMPACT - 0.3))
    const f = fwd(s.yaw)
    const left = new THREE.Vector3(f.z, 0, -f.x)
    const base = new THREE.Vector3(s.x, s.y, s.z)
    return { pos: base.clone().addScaledVector(f, -70).addScaledVector(left, 26).add(new THREE.Vector3(0, 14, 0)), target: base.clone().addScaledVector(f, 30), fov: 50 }
  },
  cockpit: (t) => {
    const s = palmState(Math.min(t, IMPACT - 0.05))
    acQuat(s.yaw, s.pitch, s.roll, tmpQ)
    const eye = new THREE.Vector3(s.x, s.y, s.z).add(off.set(B737_200.x1 - 2.6, B737_200.cy + 0.95, -0.45).applyQuaternion(tmpQ))
    const tgt = eye.clone().add(new THREE.Vector3(200, -14, 0).applyQuaternion(tmpQ))
    return { pos: eye, target: tgt, up: new THREE.Vector3(0, 1, 0).applyQuaternion(tmpQ), fov: 62, snap: true }
  },
}

export default function AF90Scene({ active, labels }: { active: boolean; labels: Label3D[] }) {
  const tex = useMemo(softTexture, [])
  const at: [number, number, number] = [IMPACT_X, DECK_Y + 2, -2]
  return (
    <SceneShell
      active={active}
      labels={labels}
      statics={STATICS}
      follows={FOLLOWS}
      initial="tower"
      background="#a9b1b8"
      fogColor="#a9b1b8"
      fog={(_t, cam) => (cam === 'cockpit' ? [140, 2600] : [60, 1700])}
      end={END}
      slowMo={[IMPACT - 8, IMPACT + 3]}
      exposure={1.0}
      bloom={0.5}
    >
      <hemisphereLight args={['#c9d2db', '#8d949a', 1.4]} />
      <directionalLight position={[-800, 1500, -400]} intensity={0.5} color="#dde4ea" />
      <Land />
      <Airport />
      <Bridge />
      <Forest area={[2400, -2600, 6200, -520]} n={1400} seed={21} color="#6d6a64" h={[8, 18]} />
      <Forest area={[-1800, 2150, 6000, 3400]} n={1100} seed={22} color="#6d6a64" h={[8, 18]} />
      <Snowfall />
      <Dc9 />
      <Palm90 />
      <Burst at={at} t0={IMPACT} size={16} color="#d7dce0" tex={tex} count={22} life={4} rise={3} />
      <Burst at={[WRECK[0], 1, WRECK[1]]} t0={IMPACT + 1.6} size={24} color="#e6ebef" tex={tex} count={30} life={5} rise={4} />
      <DebrisField at={at} t0={IMPACT} dir={[1, 0]} n={110} speed={40} spread={25} color="#8c9196" />
    </SceneShell>
  )
}
