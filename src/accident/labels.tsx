import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../store'

/** 3D sahnede bir noktaya iliştirilen DOM etiketi.
 *  drei <Html> her etiket için ayrı bir React kökü açar ve sahne sökülürken React 19 ile
 *  "removeChild" yarışına girer. Bu katman kök açmaz: etiketler sıradan DOM öğeleri olarak
 *  Canvas'ın üstünde durur, konumları her karede projeksiyonla güncellenir. */
export type Label3D = {
  id: string
  cls: string
  text: string
  /** her karede güncellenen ikinci satır (hız vb.) */
  sub?: (t: number) => string
  /** dünya konumu; null → gizli */
  pos: (t: number) => [number, number, number] | null
  /** yalnızca bu kamera kiplerinde göster */
  cams?: string[]
  /** bu kamera kiplerinde gizle */
  hideCams?: string[]
}

const els = new Map<string, HTMLDivElement>()
const v = new THREE.Vector3()

export function LabelLayer({ labels }: { labels: Label3D[] }) {
  return (
    <div className="label-layer" aria-hidden>
      {labels.map((l) => (
        <div
          key={l.id}
          ref={(el) => {
            if (el) els.set(l.id, el)
            else els.delete(l.id)
          }}
          className={`lbl ${l.cls}`}
          style={{ display: 'none' }}
        >
          <b>{l.text}</b>
          {l.sub && <span className="spd" />}
        </div>
      ))}
    </div>
  )
}

export function LabelProjector({ labels }: { labels: Label3D[] }) {
  const { camera, size } = useThree()
  useFrame(() => {
    const s = useStore.getState()
    const t = s.simT
    const cam = s.cameraOverride ?? s.camera
    for (const l of labels) {
      const el = els.get(l.id)
      if (!el) continue
      const hidden = (l.cams && !l.cams.includes(cam)) || l.hideCams?.includes(cam)
      const p = hidden ? null : l.pos(t)
      if (!p) {
        if (el.style.display !== 'none') el.style.display = 'none'
        continue
      }
      v.set(p[0], p[1], p[2]).project(camera)
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) {
        if (el.style.display !== 'none') el.style.display = 'none'
        continue
      }
      el.style.display = ''
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -50%)`
      if (l.sub) {
        const sp = el.lastElementChild
        const txt = l.sub(t)
        if (sp && sp.textContent !== txt) sp.textContent = txt
      }
    }
  })
  return null
}
