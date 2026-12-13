import { useEffect } from 'react'
import { NARRATION, NARRATION_BEATS } from '../data/narration'
import type { AccidentStory } from '../data/types'
import { audio } from '../lib/audio'
import { useStore } from '../store'
import type { Kit } from './kits/types'

/** Hikâye akışı: tek parça, kesintisiz bir bölüm gibi akar.
 *  - Zaman hiç geri sarılmaz; bir bölüm bitince sonraki kaldığı yerden başlar.
 *  - Anlatıcı sahne akarken konuşur; konuşmalar sırayla çalar, asla üst üste binmez.
 *  - Bir konuşma ya da anlatım sürerken saat, bir sonraki konuşmanın anından önce bekler:
 *    her satır tam ekrandaki anda ve yalnızca bir kez duyulur.
 *  - Kullanıcı kamera seçmedikçe kamera, olay anına göre otomatik seçilir. */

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

const beatsOf = (kit: Kit) => NARRATION_BEATS[kit.story.id] ?? []

/** olay olmayan uzun aralıklar (≥ 14 sn): anlatıcı susunca bunlar hızlı geçilir */
function deadGaps(kit: Kit): [number, number][] {
  const s = kit.story
  const ts = [
    ...s.transcript.map((l) => l.t),
    ...kit.cues.map((c) => c.t),
    ...s.chapters.flatMap((c) => [c.start, c.end]),
    ...beatsOf(kit).map((b) => b.at),
    s.impactT,
    s.simEnd,
  ]
  const u = [...new Set(ts)].sort((a, b) => a - b)
  const out: [number, number][] = []
  for (let i = 1; i < u.length; i++) if (u[i] - u[i - 1] >= 14) out.push([u[i - 1], u[i]])
  return out
}

/** t'den sonraki ilk sesli an (konuşma ya da ara anlatım) */
export function nextVoiceAt(kit: Kit, t: number) {
  let n = Infinity
  for (const l of kit.story.transcript) if (l.channel !== 'event' && !l.over && !l.overlap && l.t > t + 1e-3 && l.t < n) n = l.t
  for (const b of beatsOf(kit)) if (b.at > t + 1e-3 && b.at < n) n = b.at
  return n
}

/** otomatik kamera: bölümün başı ve sonu aynıysa (giriş bölümleri) bölüm kamerası, değilse son çekim */
export function shotAt(kit: Kit, chapter: number, t: number) {
  const c = kit.story.chapters[chapter]
  if (!kit.shots?.length || (c && c.start === c.end)) return c?.camera
  let cam = kit.shots[0][1]
  for (const [at, id] of kit.shots) if (at <= t) cam = id
  return cam
}

class Flow {
  kit: Kit | null = null
  active = false

  /** i. bölüme geç. auto: akış kendisi ilerliyor (zaman geri gitmez); değilse kullanıcı bölüme atladı */
  go(i: number, auto = false) {
    const kit = this.kit
    const c = kit?.story.chapters[i]
    if (!kit || !c) return
    const s = useStore.getState()
    if (!auto) audio.stopSpeech()
    const simT = auto ? Math.max(s.simT, c.start) : c.start
    this.active = true
    useStore.setState({
      chapter: i,
      camera: shotAt(kit, i, simT) ?? c.camera,
      simT,
      holdAt: Math.max(c.end, simT),
      playUntil: null,
      playing: true,
      ...(auto ? {} : { cameraOverride: null }),
    })
    const text = NARRATION[kit.story.id]?.[c.id]
    if (text) audio.narrate(kit.story.id, `narr|${c.id}`, text)
    this.check()
  }

  /** zaman çizelgesinde bir ana git: konuşmalar susar, o andan akmaya devam eder */
  seek(t: number) {
    const kit = this.kit
    if (!kit) return
    audio.stopSpeech()
    const i = chapterAt(kit.story, t)
    const c = kit.story.chapters[i]
    this.active = true
    useStore.setState({ simT: t, chapter: i, holdAt: Math.max(c.end, t), playUntil: null })
    this.check()
  }

  /** her an: bekleme noktasını, bölüm geçişini ve otomatik kamerayı günceller */
  check() {
    const kit = this.kit
    const s = useStore.getState()
    if (!kit || !this.active) return
    const c = kit.story.chapters[s.chapter]
    if (!c) return
    const end = Math.max(c.end, c.start)
    const busy = audio.busy()
    const narrating = audio.narrating()
    // konuşma sürüyorsa bir sonraki sesli andan hemen önce bekle: hiçbir satır öncekinin üstüne binmez.
    // anlatıcı konuşurken bölüm sonu da beklenir (anlatım, anlattığı bölümün içinde kalır)
    const voice = nextVoiceAt(kit, s.simT) - 0.05
    const hold = narrating ? Math.max(s.simT, Math.min(end, voice)) : busy ? Math.max(s.simT, voice) : end
    if (s.holdAt !== hold) useStore.setState({ holdAt: hold })
    if (s.cameraOverride == null) {
      const cam = shotAt(kit, s.chapter, s.simT)
      if (cam && cam !== s.camera) useStore.setState({ camera: cam })
    }
    if (!s.playing || narrating || s.simT < end - 0.01) return
    const next = s.chapter + 1
    if (next < kit.story.chapters.length) this.go(next, true)
    else {
      this.active = false
      useStore.setState({ playing: false, holdAt: null })
    }
  }

  /** ara anlatımlar: an geçilince anlatıcı sıraya girer */
  beats(prev: number, now: number) {
    const kit = this.kit
    if (!kit || now < prev || now - prev > 30) return
    for (const b of beatsOf(kit)) if (prev < b.at && now >= b.at) audio.narrate(kit.story.id, `beat|${b.id}`, b.text)
  }

  pause(p: boolean) {
    if (p) audio.pauseSpeech()
    else audio.resumeSpeech()
  }

  stop() {
    audio.stopSpeech()
    this.active = false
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
      if (s.simT !== prev.simT && s.playing) flow.beats(prev.simT, s.simT)
      if (s.simT !== prev.simT || s.cameraOverride !== prev.cameraOverride) flow.check()
    })
    // konuşma bitince saat beklemedeyse ilerlesin diye sık kontrol
    const id = setInterval(() => flow.check(), 120)
    return () => {
      clearInterval(id)
      unsub()
      flow.stop()
    }
  }, [kit, active])
}
