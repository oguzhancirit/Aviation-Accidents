import { forwardRef, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { ThreeElements } from '@react-three/fiber'

/** Boeing 747-100/200 — gerçek ölçülere yakın, prosedürel model.
 *  Uzunluk ≈ 70,6 m · kanat açıklığı ≈ 59,6 m · yükseklik ≈ 19,3 m · gövde çapı ≈ 6,5 m
 *  İleri yön +x, yukarı +y. Orijin: ana iniş takımları altında yer seviyesi. */

export type Livery = {
  name: string
  top: string
  band: string
  cheat: string
  pin?: string
  belly: string
  tail: string
  title: string
  titleColor: string
  subtitle?: string
  shipName: string
  reg: string
  tailMark: 'klm' | 'panam'
}

export const KLM_LIVERY: Livery = {
  name: 'KLM',
  top: '#5aa9df',
  band: '#5aa9df',
  cheat: '#0d3a7a',
  pin: '#ffffff',
  belly: '#aeb6bf',
  tail: '#f4f6f8',
  title: 'KLM',
  titleColor: '#0d3a7a',
  subtitle: 'Royal Dutch Airlines',
  shipName: 'Rijn',
  reg: 'PH-BUF',
  tailMark: 'klm',
}

export const PANAM_LIVERY: Livery = {
  name: 'Pan Am',
  top: '#f5f6f7',
  band: '#f5f6f7',
  cheat: '#1559b0',
  pin: '#0e3f80',
  belly: '#b9bfc6',
  tail: '#f5f6f7',
  title: 'Pan Am',
  titleColor: '#1559b0',
  shipName: 'Clipper Victor',
  reg: 'N736PA',
  tailMark: 'panam',
}

const CENTER_Y = 5.1
const R = 3.25

function radiusAt(h: number) {
  // h: -35 (kuyruk) … +35 (burun)
  if (h < -33.5) return 0.35 + (h + 35) * 0.3
  if (h < -18) {
    const u = (h + 33.5) / 15.5
    return 0.8 + (R - 0.8) * Math.sin((u * Math.PI) / 2) ** 1.2
  }
  if (h < 27) return R
  const u = (h - 27) / 8
  return R * Math.sqrt(Math.max(0, 1 - u ** 2.2)) + 0.05
}

function liveryTexture(l: Livery) {
  const W = 512
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  for (let px = 0; px < W; px++) {
    const u = (px + 0.5) / W
    const e = -Math.sin(2 * Math.PI * u) // +1 tavan, -1 karın
    let col = l.belly
    if (e > 0.5) col = l.top
    else if (e > 0.42) col = l.band
    else if (e > 0.12) col = l.cheat
    else if (e > 0.07) col = l.pin ?? l.cheat
    else if (e > -0.25) col = l.top === l.band ? l.top : '#f4f6f8'
    g.fillStyle = col
    g.fillRect(px, 0, 1, H)
  }
  // pencere sırası (her iki yanda e ≈ 0.27)
  g.fillStyle = '#10161f'
  const winE = 0.27
  const uA = Math.asin(-winE) / (2 * Math.PI)
  const uRight = (1 + uA) % 1 // ≈ 0.96 ve 0.54
  const uLeft = 0.5 - uA
  for (const uc of [uRight, uLeft]) {
    for (let h = -24; h < 26; h += 0.9) {
      if (h > -1.5 && h < 1.5) continue // kanat üstü çıkış
      const v = (h + 35) / 70
      g.fillRect(uc * W - 3, (1 - v) * H - 2.5, 6, 5)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function textTexture(lines: { text: string; font: string; color: string; y: number }[], w = 1024, h = 256) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.textBaseline = 'middle'
  for (const l of lines) {
    g.font = l.font
    g.fillStyle = l.color
    g.fillText(l.text, 8, l.y)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function tailTexture(l: Livery) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')!
  g.clearRect(0, 0, 512, 512)
  if (l.tailMark === 'panam') {
    // Pan Am küre logosu
    const cx = 256
    const cy = 256
    const r = 150
    g.fillStyle = '#1559b0'
    g.beginPath()
    g.arc(cx, cy, r, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#ffffff'
    g.lineWidth = 16
    for (const k of [-0.62, -0.22, 0.22, 0.62]) {
      g.beginPath()
      g.ellipse(cx, cy + k * r, Math.sqrt(1 - k * k) * r, 14, 0, 0, Math.PI * 2)
      g.stroke()
    }
  } else {
    // KLM yazısı ve basit taç
    g.fillStyle = '#0d3a7a'
    g.font = '800 150px Inter Variable, Arial, sans-serif'
    g.textAlign = 'center'
    g.fillText('KLM', 256, 330)
    g.beginPath()
    g.moveTo(170, 200)
    g.lineTo(200, 130)
    g.lineTo(228, 180)
    g.lineTo(256, 105)
    g.lineTo(284, 180)
    g.lineTo(312, 130)
    g.lineTo(342, 200)
    g.closePath()
    g.fill()
  }
  g.fillStyle = '#2b2f36'
  g.font = '600 40px Inter Variable, Arial, sans-serif'
  g.textAlign = 'center'
  g.fillText(l.reg, 256, 470)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function wingShape(rootLE: number, rootTE: number, tipLE: number, tipTE: number, span: number, root = 3) {
  const s = new THREE.Shape()
  s.moveTo(rootLE, 0)
  s.lineTo(tipLE, span)
  s.lineTo(tipTE, span)
  s.lineTo(rootTE, root)
  s.lineTo(rootTE, -root)
  s.lineTo(tipTE, -span)
  s.lineTo(tipLE, -span)
  s.closePath()
  return s
}

type Props = ThreeElements['group'] & { livery: Livery; landingLights?: boolean; beams?: boolean; damage?: number; roofTorn?: boolean }

const Boeing747 = forwardRef<THREE.Group, Props>(function Boeing747({ livery, landingLights, beams = true, damage = 0, roofTorn = false, ...rest }, ref) {
  const geo = useMemo(() => {
    const prof: THREE.Vector2[] = []
    for (let h = -35; h <= 35.001; h += 0.5) prof.push(new THREE.Vector2(radiusAt(h), h))
    const fuselage = new THREE.LatheGeometry(prof, 48)
    const half = new THREE.Shape()
    half.moveTo(8, 0)
    half.lineTo(6.5, 3.2)
    half.lineTo(-13.6, 29.8)
    half.lineTo(-17.3, 29.8)
    half.lineTo(-12.2, 12)
    half.lineTo(-9.8, 3.2)
    half.lineTo(-10, 0)
    half.closePath()
    const wing = new THREE.ExtrudeGeometry(half, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.2, bevelSegments: 2 })
    const hstab = new THREE.ExtrudeGeometry(wingShape(-25.5, -33.5, -33.2, -36, 11, 1.2), { depth: 0.35, bevelEnabled: false })
    const fin = new THREE.Shape()
    fin.moveTo(-23.5, 0)
    fin.lineTo(-32.8, 14.2)
    fin.lineTo(-36.2, 14.2)
    fin.lineTo(-35.6, 0)
    fin.closePath()
    const vtail = new THREE.ExtrudeGeometry(fin, { depth: 0.7, bevelEnabled: false })
    return { fuselage, wing, hstab, vtail }
  }, [])

  const mats = useMemo(() => {
    const body = new THREE.MeshStandardMaterial({ map: liveryTexture(livery), roughness: 0.42, metalness: 0.15 })
    const hump = new THREE.MeshStandardMaterial({ color: livery.top, roughness: 0.42, metalness: 0.15 })
    const wing = new THREE.MeshStandardMaterial({ color: '#c3c9d0', roughness: 0.5, metalness: 0.35 })
    const tail = new THREE.MeshStandardMaterial({ color: livery.tail, roughness: 0.45, metalness: 0.1 })
    const engine = new THREE.MeshStandardMaterial({ color: '#d5d9de', roughness: 0.35, metalness: 0.45 })
    const belly = new THREE.MeshStandardMaterial({ color: livery.belly, roughness: 0.4, metalness: 0.4 })
    const torn = new THREE.MeshStandardMaterial({ color: '#191716', roughness: 1, flatShading: true })
    const dark = new THREE.MeshStandardMaterial({ color: '#15191f', roughness: 0.6 })
    const glass = new THREE.MeshStandardMaterial({ color: '#0a0f16', roughness: 0.1, metalness: 0.6 })
    const titleTex = textTexture([
      { text: livery.title, font: '800 150px Inter Variable, Arial, sans-serif', color: livery.titleColor, y: 110 },
      ...(livery.subtitle ? [{ text: livery.subtitle, font: '600 58px Inter Variable, Arial, sans-serif', color: livery.titleColor, y: 210 }] : []),
    ])
    const title = new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const nameTex = textTexture([{ text: livery.shipName, font: 'italic 600 120px Inter Variable, Arial, sans-serif', color: '#1f2a37', y: 128 }])
    const name = new THREE.MeshBasicMaterial({ map: nameTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const tailLogo = new THREE.MeshBasicMaterial({ map: tailTexture(livery), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const light = new THREE.MeshBasicMaterial({ color: '#fffbe8', toneMapped: false })
    const beam = new THREE.MeshBasicMaterial({
      color: '#fff6d6',
      transparent: true,
      opacity: 0.07,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    return { body, hump, wing, tail, engine, dark, glass, title, name, tailLogo, light, beam, belly, torn }
  }, [livery])

  // yanık/hasar: malzemeleri karart
  useEffect(() => {
    const k = 1 - 0.78 * damage
    for (const m of [mats.body, mats.hump, mats.wing, mats.tail, mats.engine, mats.belly]) m.color.setScalar(1).multiplyScalar(k)
    mats.hump.color.set(livery.top).multiplyScalar(k)
    mats.wing.color.set('#c3c9d0').multiplyScalar(k)
    mats.tail.color.set(livery.tail).multiplyScalar(k)
    mats.engine.color.set('#d5d9de').multiplyScalar(k)
    mats.belly.color.set(livery.belly).multiplyScalar(k)
    for (const m of [mats.title, mats.name, mats.tailLogo]) m.opacity = 1 - damage * 0.85
  }, [damage, mats, livery])

  const titleY = CENTER_Y + R * 0.62
  const titleZ = R * Math.cos(Math.asin(0.62)) + 0.06

  return (
    <group ref={ref} {...rest}>
      {/* gövde */}
      <mesh geometry={geo.fuselage} material={mats.body} position={[0, CENTER_Y, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow />
      {/* üst kat (hump) */}
      <mesh material={mats.hump} position={[19.5, CENTER_Y + 1.9, 0]} scale={[12.5, 2.6, 2.35]} castShadow visible={!roofTorn}>
        <sphereGeometry args={[1, 40, 24]} />
      </mesh>
      {roofTorn && (
        <group>
          {/* KLM'nin kopardığı üst gövde: açık kalan, yanmış iç yapı */}
          <mesh material={mats.torn} position={[12, CENTER_Y + 2.3, 0]} scale={[22, 1.4, 3.0]}>
            <icosahedronGeometry args={[1, 2]} />
          </mesh>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} material={mats.torn} position={[2 + i * 2.6, CENTER_Y + 3 + (i % 3) * 0.5, (i % 2 ? 1 : -1) * 2.4]} rotation={[0.4 * i, 0.7 * i, 0.2]} scale={[1.6, 0.8, 0.12]}>
              <boxGeometry />
            </mesh>
          ))}
        </group>
      )}
      {/* üst kat pencereleri (her yanda 3) */}
      {!roofTorn &&
        [1, -1].flatMap((s) =>
          [15.6, 17.0, 18.4].map((x) => (
            <mesh key={`${s}${x}`} material={mats.glass} position={[x, CENTER_Y + 2.55, s * 2.18]}>
              <boxGeometry args={[0.5, 0.4, 0.1]} />
            </mesh>
          )),
        )}
      {/* kokpit camları */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={mats.glass} position={[30.3, CENTER_Y + 2.75, s * 0.9]} rotation={[0, s * 0.5, 0]}>
          <boxGeometry args={[0.9, 0.42, 0.9]} />
        </mesh>
      ))}
      {/* başlıklar (her iki yan) */}
      {[1, -1].map((s) => (
        <group key={s} rotation={[0, s === 1 ? 0 : Math.PI, 0]}>
          <mesh material={mats.title} position={[s * 6, titleY, titleZ]} rotation={[-0.35, 0, 0]}>
            <planeGeometry args={[14, 3.5]} />
          </mesh>
          <mesh material={mats.name} position={[s * 22, CENTER_Y + 0.6, R + 0.05]}>
            <planeGeometry args={[5.5, 1.2]} />
          </mesh>
          <mesh material={mats.tailLogo} position={[s * -31.5, CENTER_Y + 8.8, 0.42]}>
            <planeGeometry args={[6.5, 6.5]} />
          </mesh>
        </group>
      ))}
      {/* kanat: iki yarım, ≈7° dihedral */}
      {[1, -1].map((s) => (
        <group key={s} position={[0, CENTER_Y - 2.1, 0]} rotation={[s * 0.12, 0, 0]} scale={[1, 1, s === 1 ? 1 : -1]}>
          <mesh geometry={geo.wing} material={mats.wing} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow />
          {/* flap ray kaportaları */}
          {[7.5, 13, 18.5, 23.5].map((z) => (
            <mesh key={z} material={mats.wing} position={[-9.8 - 6.2 * ((z - 3) / 26.8) - 1.2, -0.35, -z]} scale={[3.6, 0.55, 0.55]} castShadow>
              <sphereGeometry args={[1, 12, 8]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* kanat-gövde birleşim kaportası */}
      <mesh material={mats.belly} position={[-1, CENTER_Y - 2.4, 0]} scale={[13, 1.6, 3.4]} castShadow>
        <sphereGeometry args={[1, 24, 12]} />
      </mesh>
      {/* yatay stabilize */}
      <mesh geometry={geo.hstab} material={mats.wing} position={[0, CENTER_Y + 0.9, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow />
      {/* dikey kuyruk */}
      <mesh geometry={geo.vtail} material={mats.tail} position={[0, CENTER_Y + 2.4, -0.35]} castShadow />
      {/* motorlar */}
      {[
        [0.6, 11.8, 2.5],
        [-5.8, 21.2, 3.0],
      ].flatMap(([x, z, y]) =>
        [1, -1].map((s) => (
          <group key={`${x}${s}`} position={[x, y, s * z]}>
            <mesh material={mats.engine} rotation={[0, 0, -Math.PI / 2]} castShadow>
              <cylinderGeometry args={[1.25, 1.1, 6.6, 28]} />
            </mesh>
            <mesh material={mats.dark} position={[3.0, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[1.08, 28]} />
            </mesh>
            {/* giriş dudağı */}
            <mesh material={mats.engine} position={[3.3, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[1.18, 0.14, 10, 32]} />
            </mesh>
            {/* fan göbeği */}
            <mesh material={mats.engine} position={[3.0, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.35, 0.7, 16]} />
            </mesh>
            {/* egzoz konisi */}
            <mesh material={mats.dark} position={[-3.9, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.75, 1.8, 18]} />
            </mesh>
            <mesh material={mats.wing} position={[-0.5, 1.4, 0]}>
              <boxGeometry args={[5, 1.4, 0.4]} />
            </mesh>
          </group>
        )),
      )}
      {/* iniş takımları */}
      {[
        [27, 0],
        [-1, 2.2],
        [-1, -2.2],
        [-4.5, 5.2],
        [-4.5, -5.2],
      ].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh material={mats.dark} position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 2.4, 8]} />
          </mesh>
          <mesh material={mats.dark} position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.62, 0.62, 1.5, 16]} />
          </mesh>
        </group>
      ))}
      {/* iniş farları ve ışık hüzmesi */}
      {landingLights && (
        <group>
          {[1, -1].map((s) => (
            <group key={s} position={[4.5, CENTER_Y - 1.6, s * 5.5]}>
              <mesh material={mats.light}>
                <sphereGeometry args={[0.45, 12, 12]} />
              </mesh>
              {beams && (
                <mesh material={mats.beam} position={[45, -1.5, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <coneGeometry args={[7, 90, 24, 1, true]} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      )}
      {/* çarpışma önleme ışığı */}
      <mesh position={[2, CENTER_Y + R + 0.1, 0]}>
        <sphereGeometry args={[0.22, 8, 8]} />
        <meshBasicMaterial color="#ff3a2f" toneMapped={false} />
      </mesh>
    </group>
  )
})

export default Boeing747
