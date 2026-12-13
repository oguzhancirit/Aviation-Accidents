import type { ComponentType } from 'react'
import type { AccidentStory } from '../../data/types'
import type { Label3D } from '../labels'

export type AudioState = { thrust: number; near: boolean; static: number }
export type Cue = { t: number; kind: 'impact' | 'heterodyne' | 'chime' | 'shaker'; dur?: number }

/** Bir kazanın inceleme ekranını çalıştıran her şey: hikâye verisi + 3D sahne + HUD + ses profili */
export type Kit = {
  story: AccidentStory
  Scene: ComponentType<{ active: boolean; labels: Label3D[] }>
  cams: { id: string; label: string }[]
  labels: Label3D[]
  Hud: ComponentType
  /** kokpit kipinde ön cam çerçevesi; diğer kiplerde null döner */
  Cockpit: ComponentType
  title: string
  subtitle: string
  /** sahnenin altındaki şematiklik notu */
  note: string
  speeds: number[]
  /** 1× hızda yavaşlatılan aralık (çarpışma anı) */
  slowMo?: [number, number]
  /** sim 0'ın günün saniyesi cinsinden saati ve saat dilimi etiketi */
  t0: number
  tz: string
  tlLabels: { t: number; label: string; red?: boolean }[]
  audio: (t: number, cam: string) => AudioState
  cues: Cue[]
  /** otomatik kamera yönetmeni: [sim saniyesi, kamera] — kullanıcı kamera seçmedikçe uygulanır */
  shots?: [number, string][]
}

export const hms = (h: number, m: number, s = 0) => h * 3600 + m * 60 + s
