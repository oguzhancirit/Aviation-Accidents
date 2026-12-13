import { Line } from '@react-three/drei'
import FacingHtml from '../lib/FacingHtml'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Accident, Airport, Flight } from '../data/accidents'
import { arcPoints, latLonToVec3 } from '../lib/geo'
import { useStore } from '../store'

function PlaneMesh({ color }: { color: string }) {
  // küçük, sade bir uçak silueti (ileri yön +Z)
  const shape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 1)
    s.lineTo(0.12, 0.55)
    s.lineTo(0.12, 0.25)
    s.lineTo(0.95, -0.15)
    s.lineTo(0.95, -0.3)
    s.lineTo(0.12, -0.12)
    s.lineTo(0.1, -0.65)
    s.lineTo(0.38, -0.88)
    s.lineTo(0.38, -1)
    s.lineTo(0, -0.88)
    s.lineTo(-0.38, -1)
    s.lineTo(-0.38, -0.88)
    s.lineTo(-0.1, -0.65)
    s.lineTo(-0.12, -0.12)
    s.lineTo(-0.95, -0.3)
    s.lineTo(-0.95, -0.15)
    s.lineTo(-0.12, 0.25)
    s.lineTo(-0.12, 0.55)
    s.closePath()
    return s
  }, [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} scale={0.028}>
      <shapeGeometry args={[shape]} />
      <meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  )
}

function FlyingPlane({ pts, flight, onOpen, locked, show }: { pts: THREE.Vector3[]; flight: Flight; onOpen: () => void; locked: boolean; show: boolean }) {
  const g = useRef<THREE.Group>(null)
  const [hover, setHover] = useState(false)
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts), [pts])
  const t0 = useMemo(() => Math.random() * 0.3, [])
  const anchor = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }) => {
    if (!g.current) return
    // 0→1 arası uçuş, sonunda kaza noktasında kısa bekleme
    const cyc = ((clock.elapsedTime * 0.09 + t0) % 1.25) / 1.0
    const u = Math.min(cyc, 0.985)
    const p = curve.getPointAt(u)
    const ahead = curve.getPointAt(Math.min(u + 0.01, 1))
    g.current.position.copy(p)
    anchor.copy(p)
    const up = p.clone().normalize()
    const m = new THREE.Matrix4().lookAt(p, ahead, up)
    g.current.quaternion.setFromRotationMatrix(m)
    g.current.rotateY(Math.PI)
  })

  return (
    <group
      ref={g}
      visible={show}
      onClick={(e) => {
        if (!show) return
        e.stopPropagation()
        if (!locked) onOpen()
      }}
      onPointerOver={(e) => {
        if (!show) return
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = locked ? 'not-allowed' : 'pointer'
      }}
      onPointerOut={() => {
        setHover(false)
        document.body.style.cursor = ''
      }}
    >
      <PlaneMesh color={hover ? '#ffffff' : flight.color} />
      <mesh visible={false}>
        <sphereGeometry args={[0.07, 8, 8]} />
      </mesh>
      <FacingHtml anchor={anchor} hide={!show} center position={[0, 0.045, 0]} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`plane-tag ${hover ? 'on' : ''}`} style={{ borderColor: flight.color }}>
          <b>{flight.number}</b>
          {hover && !locked && <span> · incelemek için tıkla</span>}
        </div>
      </FacingHtml>
    </group>
  )
}

function AirportPin({ ap, dim, show }: { ap: Airport; dim?: boolean; show: boolean }) {
  const p = latLonToVec3(ap.lat, ap.lon, 1.002)
  return (
    <group position={p} visible={show}>
      <mesh>
        <sphereGeometry args={[0.006, 12, 12]} />
        <meshBasicMaterial color={dim ? '#8aa0b8' : '#e8f2ff'} />
      </mesh>
      <FacingHtml anchor={p} hide={!show} center position={p.clone().normalize().multiplyScalar(0.02)} zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`ap-tag ${dim ? 'dim' : ''}`}>{ap.code}</div>
      </FacingHtml>
    </group>
  )
}

export function SiteMarker({ acc, active }: { acc: Accident; active: boolean }) {
  const ring = useRef<THREE.Mesh>(null)
  const p = latLonToVec3(acc.site.lat, acc.site.lon, 1.003)
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize()), [p])
  const select = useStore((s) => s.select)
  useFrame(({ clock }) => {
    if (!ring.current) return
    const k = (clock.elapsedTime * 0.8) % 1
    ring.current.scale.setScalar(1 + k * 2.2)
    ;(ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8
  })
  const color = acc.locked ? '#9fb3c8' : '#ff5a4f'
  return (
    <group position={p} quaternion={q}>
      <mesh>
        <circleGeometry args={[0.009, 24]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {active && (
        <mesh ref={ring}>
          <ringGeometry args={[0.011, 0.014, 32]} />
          <meshBasicMaterial color={color} transparent toneMapped={false} />
        </mesh>
      )}
      <FacingHtml anchor={p} center position={[0, 0, 0.03]} zIndexRange={[7, 0]}>
        <button className={`site-tag ${active ? 'active' : ''} ${acc.locked ? 'locked' : ''}`} onClick={() => select(acc.id)}>
          <span className="tri">▲</span>
          {acc.title.split(' — ')[0]}
          <span className="count">{acc.fatalities}</span>
        </button>
      </FacingHtml>
    </group>
  )
}

export default function Routes({ acc, show }: { acc: Accident; show: boolean }) {
  const open = useStore((s) => s.openAccident)
  const airports = useMemo(() => {
    const m = new Map<string, { ap: Airport; planned: boolean }>()
    acc.flights.forEach((f) =>
      f.legs.forEach((l) => {
        if (!m.has(l.from.code)) m.set(l.from.code, { ap: l.from, planned: false })
        const prev = m.get(l.to.code)
        m.set(l.to.code, { ap: l.to, planned: (prev ? prev.planned : true) && !!l.planned })
      }),
    )
    return [...m.values()]
  }, [acc])

  return (
    <group>
      {airports.map(({ ap, planned }) => (
        <AirportPin key={ap.code} ap={ap} dim={planned} show={show} />
      ))}
      {acc.flights.map((f) => {
        // uçak simgesi son uçulan ayakta; hiç uçulmamışsa (kalkışta kaza) ilk planlı ayakta
        const flown = f.legs.map((l) => !l.planned).lastIndexOf(true)
        const planeLeg = flown >= 0 ? flown : 0
        return f.legs.map((l, i) => {
          const pts = arcPoints(l.from, l.to)
          const isLast = i === planeLeg
          return (
            <group key={f.number + i} visible={show}>
              <Line
                points={pts}
                color={f.color}
                lineWidth={l.planned ? 1.2 : 2.2}
                dashed={l.planned}
                dashSize={0.02}
                gapSize={0.015}
                transparent
                opacity={l.planned ? 0.55 : 0.95}
              />
              {isLast && <FlyingPlane pts={pts} flight={f} locked={acc.locked} show={show} onOpen={() => open(acc.id)} />}
            </group>
          )
        })
      })}
    </group>
  )
}
