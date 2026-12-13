import { create } from 'zustand'
import type { CameraPreset } from './data/types'
import { audio } from './lib/audio'

export type View = 'globe' | 'accident'

type State = {
  view: View
  year: number | 'all'
  selectedId: string | null
  openAccident: (id: string) => void
  backToGlobe: () => void
  setYear: (y: number | 'all') => void
  select: (id: string | null) => void
  // accident sim
  simT: number
  playing: boolean
  speed: number
  playUntil: number | null
  /** hikâye akışı: saat burada durur ama "oynuyor" kalır (anlatıcı konuşurken / bölüm sonunda) */
  holdAt: number | null
  /** boş süreler: bu aralıklar hızlı geçilir */
  gaps: [number, number][]
  chapter: number
  camera: CameraPreset
  cameraOverride: CameraPreset | null
  setSimT: (t: number) => void
  setPlaying: (p: boolean) => void
  setSpeed: (s: number) => void
  goChapter: (i: number, start: number, end: number, cam: CameraPreset) => void
  setCameraOverride: (c: CameraPreset | null) => void
}

export const useStore = create<State>((set) => ({
  view: 'globe',
  year: 1977,
  selectedId: 'tenerife',
  openAccident: (id) => {
    audio.enable() // tıklama anında: hikâye sesli başlasın
    set({ view: 'accident', selectedId: id, simT: 0, chapter: 0, playing: false, playUntil: null, holdAt: null, cameraOverride: null })
  },
  backToGlobe: () => set({ view: 'globe', playing: false }),
  setYear: (year) => set({ year }),
  select: (selectedId) => set({ selectedId }),
  simT: 0,
  playing: false,
  speed: 1,
  playUntil: null,
  holdAt: null,
  gaps: [],
  chapter: 0,
  camera: 'top',
  cameraOverride: null,
  setSimT: (simT) => set({ simT }),
  setPlaying: (playing) => set(playing ? { playing } : { playing, playUntil: null }),
  setSpeed: (speed) => set({ speed }),
  goChapter: (chapter, start, end, camera) =>
    set({ chapter, simT: start, playUntil: end > start ? end : null, playing: end > start, camera, cameraOverride: null }),
  setCameraOverride: (cameraOverride) => set({ cameraOverride }),
}))
