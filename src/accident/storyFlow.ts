import { useEffect } from 'react'
import { NARRATION } from '../data/narration'
import type { AccidentStory } from '../data/types'
import { audio } from '../lib/audio'
import { useStore } from '../store'
import type { Kit } from './kits/types'

/** Hikâye akışı: bölüm başında anlatıcı konuşur (sahne donar), sonra bölümün olayları oynar ve
 *  kendiliğinden sonraki bölüme geçilir. Kullanıcı duraklatabilir, geri sarabilir; akış oradan sürer. */

/** zamana göre bölüm: başlangıcı ≤ t < bitişi olan son bölüm; yoksa başlangıcı ≤ t olan son bölüm */
export function chapterAt(story: AccidentStory, t: number) {
  let inRange = -1
  let started = 0
  story.chapters.forEach((c, i) => {
    if (c.start <= t) started = i
    if (c.start <= t && t < c.end) inRange = i
  })
  return inRange >= 0 ? inRange : started
}

/** olay olmayan uzun aralıklar (≥ 14 sn): bunlar hızlı geçilir */
function deadGaps(kit: Kit): [number, number][] {
  const s = kit.story
  const ts = [
    ...s.transcript.map((l) => l.t),
    ...kit.cues.map((c) => c.t),
    ...s.chapters.flatMap((c) => [c.start, c.end]),
    s.impactT,
    s.simEnd,
  ]
  const u = [...new Set(ts)].sort((a, b) => a - b)
  const out: [number, number][] = []
  for (let i = 1; i < u.length; i++) if (u[i] - u[i - 1] >= 14) out.push([u[i - 1], u[i]])
  return out
}

type Phase = 'narrate' | 'act' | 'idle'

class Flow {
  kit: Kit | null = null
  phase: Phase = 'idle'
  private cancel: (() => void) | null = null
  private token = 0

  private stopNarration() {
    this.token++
    this.cancel?.()
    this.cancel = null
  }

  /** i. bölümü baştan başlat: önce anlatıcı, sonra olaylar */
  go(i: number) {
    const kit = this.kit
    const c = kit?.story.chapters[i]
    if (!kit || !c) return
    this.stopNarration()
    audio.stopSpeech()
    const tok = this.token
    this.phase = 'narrate'
    useStore.setState({ chapter: i, camera: c.camera, cameraOverride: null, simT: c.start, holdAt: c.start, playUntil: null, playing: true })
    const text = NARRATION[kit.story.id]?.[c.id]
    const act = () => {
      if (tok !== this.token) return
      this.cancel = null
      this.phase = 'act'
      useStore.setState({ holdAt: Math.max(c.end, c.start) })
      this.check()
    }
    if (text) this.cancel = audio.narrate(kit.story.id, c.id, text, act)
    else act()
  }

  /** zaman çizelgesinde bir ana git: anlatıcı susar, o andan oynamaya devam eder */
  seek(t: number) {
    const kit = this.kit
    if (!kit) return
    this.stopNarration()
    audio.stopSpeech()
    const i = chapterAt(kit.story, t)
    const c = kit.story.chapters[i]
    this.phase = 'act'
    useStore.setState({ simT: t, chapter: i, camera: c.camera, holdAt: Math.max(c.end, t), playUntil: null })
  }

  /** bölüm sonuna gelindiyse sonrakine geç */
  check() {
    const kit = this.kit
    const s = useStore.getState()
    if (!kit || this.phase !== 'act' || !s.playing || s.holdAt == null || s.simT < s.holdAt - 0.01) return
    const next = s.chapter + 1
    if (next < kit.story.chapters.length) this.go(next)
    else {
      this.phase = 'idle'
      useStore.setState({ playing: false, holdAt: null })
    }
  }

  pause(p: boolean) {
    if (p) audio.pauseSpeech()
    else audio.resumeSpeech()
  }

  stop() {
    this.stopNarration()
    this.phase = 'idle'
    this.kit = null
    useStore.setState({ holdAt: null, gaps: [] })
  }
}

export const flow = new Flow()

export function useStoryFlow(kit: Kit, active: boolean) {
  useEffect(() => {
    if (!active) return
    flow.kit = kit
    useStore.setState({ gaps: deadGaps(kit) })
    flow.go(0)
    const unsub = useStore.subscribe((s, prev) => {
      if (s.playing !== prev.playing) flow.pause(!s.playing)
      if (s.simT !== prev.simT || s.holdAt !== prev.holdAt) flow.check()
    })
    return () => {
      unsub()
      flow.stop()
    }
  }, [kit, active])
}
