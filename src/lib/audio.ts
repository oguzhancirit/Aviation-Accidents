/** Sahne sesleri — canlandırmadır, gerçek CVR/ATC kaydı DEĞİLDİR.
 *  - Telsiz: sürekli hafif cızırtı + bas-konuş (squelch) patlamaları
 *  - Konuşmalar: Web Speech API (konuşmacıya göre dil/aksan/ton)
 *  - Heterodyne: aynı anda iki yayının oluşturduğu ıslık
 *  - KLM kalkış itkisi ve çarpışma */

import type { Speaker, TranscriptLine } from '../data/types'

type VoicePref = { langs: string[]; pitch: number; rate: number }

const VOICES: Record<string, VoicePref> = {
  TWR: { langs: ['es-ES', 'es-MX', 'es', 'en-GB'], pitch: 0.95, rate: 0.98 },
  'KLM-RT': { langs: ['nl-NL', 'nl', 'en-GB'], pitch: 1.0, rate: 1.08 },
  'KLM-CAPT': { langs: ['nl-NL', 'nl', 'en-GB'], pitch: 0.85, rate: 1.05 },
  'KLM-FO': { langs: ['nl-NL', 'nl', 'en-GB'], pitch: 1.05, rate: 1.1 },
  'KLM-FE': { langs: ['nl-NL', 'nl', 'en-GB'], pitch: 0.95, rate: 1.0 },
  'PAA-RT': { langs: ['en-US'], pitch: 1.0, rate: 1.05 },
  'PAA-CAPT': { langs: ['en-US'], pitch: 0.85, rate: 1.1 },
  'PAA-FO': { langs: ['en-US'], pitch: 1.05, rate: 1.2 },
  'PAA-FE': { langs: ['en-US'], pitch: 0.95, rate: 1.05 },
  EVENT: { langs: ['en-US'], pitch: 1, rate: 1 },
}

class AudioEngine {
  ctx: AudioContext | null = null
  master: GainNode | null = null
  staticGain: GainNode | null = null
  engineGain: GainNode | null = null
  engineFilter: BiquadFilterNode | null = null
  enabled = false
  private noise: AudioBuffer | null = null
  private voices: SpeechSynthesisVoice[] = []
  /** üretilmiş ses dosyaları: kaza id → anahtar → dosya yolu (public/audio/manifest.json) */
  private manifest: Record<string, Record<string, string>> = {}
  private clips = new Set<HTMLAudioElement>()

  enable() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.9
      this.master.connect(this.ctx.destination)
      this.noise = this.makeNoise(3)
      this.startStatic()
      this.startEngine()
      this.loadVoices()
      fetch('./audio/manifest.json')
        .then((r) => (r.ok ? r.json() : {}))
        .then((m) => (this.manifest = m ?? {}))
        .catch(() => {})
    }
    this.ctx.resume()
    this.enabled = true
  }

  disable() {
    this.enabled = false
    this.ctx?.suspend()
    this.stopSpeech()
  }

  private loadVoices() {
    if (!('speechSynthesis' in window)) return
    const load = () => (this.voices = speechSynthesis.getVoices())
    load()
    speechSynthesis.onvoiceschanged = load
  }

  private makeNoise(sec: number) {
    const ctx = this.ctx!
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return b
  }

  private startStatic() {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 2200
    bp.Q.value = 0.7
    this.staticGain = ctx.createGain()
    this.staticGain.gain.value = 0.0
    src.connect(bp).connect(this.staticGain).connect(this.master!)
    src.start()
  }

  private startEngine() {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    this.engineFilter = ctx.createBiquadFilter()
    this.engineFilter.type = 'lowpass'
    this.engineFilter.frequency.value = 300
    const whine = ctx.createOscillator()
    whine.type = 'sawtooth'
    whine.frequency.value = 180
    const wg = ctx.createGain()
    wg.gain.value = 0.02
    this.engineGain = ctx.createGain()
    this.engineGain.gain.value = 0
    src.connect(this.engineFilter).connect(this.engineGain)
    whine.connect(wg).connect(this.engineFilter)
    this.engineGain.connect(this.master!)
    src.start()
    whine.start()
    ;(this as unknown as { whine: OscillatorNode }).whine = whine
  }

  /** Telsiz kanalı açıkken arka plan cızırtısı */
  setStatic(level: number) {
    if (!this.ctx || !this.staticGain) return
    this.staticGain.gain.setTargetAtTime(level * 0.035, this.ctx.currentTime, 0.2)
  }

  /** 0…1 itki; KLM kalkış koşusu */
  setEngine(thrust: number, near: boolean) {
    if (!this.ctx || !this.engineGain || !this.engineFilter) return
    const now = this.ctx.currentTime
    this.engineGain.gain.setTargetAtTime(thrust * (near ? 0.5 : 0.22), now, 0.3)
    this.engineFilter.frequency.setTargetAtTime(250 + thrust * 1400, now, 0.4)
    const w = (this as unknown as { whine?: OscillatorNode }).whine
    w?.frequency.setTargetAtTime(140 + thrust * 260, now, 0.5)
  }

  /** Bas-konuş patlaması (squelch tail) */
  squelch(len = 0.12, vol = 0.25) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 2600
    bp.Q.value = 0.9
    const g = ctx.createGain()
    const t = ctx.currentTime
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + len)
    src.connect(bp).connect(g).connect(this.master!)
    src.start(t, Math.random() * 2, len + 0.05)
  }

  /** Eş zamanlı iki yayın: ıslık + bozuk ses */
  heterodyne(sec = 3.5) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.16, t + 0.08)
    g.gain.setValueAtTime(0.16, t + sec - 0.2)
    g.gain.linearRampToValueAtTime(0, t + sec)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1800
    bp.Q.value = 0.6
    for (const [f, drift] of [
      [1180, 60],
      [1235, -40],
      [2410, 90],
    ]) {
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.setValueAtTime(f, t)
      o.frequency.linearRampToValueAtTime(f + drift, t + sec)
      const og = ctx.createGain()
      og.gain.value = 0.25
      o.connect(og).connect(bp)
      o.start(t)
      o.stop(t + sec)
    }
    const n = ctx.createBufferSource()
    n.buffer = this.noise
    const ng = ctx.createGain()
    ng.gain.value = 0.5
    n.connect(ng).connect(bp)
    n.start(t, 0, sec)
    bp.connect(g).connect(this.master!)
  }

  impact() {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(2500, t)
    lp.frequency.exponentialRampToValueAtTime(120, t + 3.5)
    const g = ctx.createGain()
    g.gain.setValueAtTime(1.0, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 4)
    src.connect(lp).connect(g).connect(this.master!)
    src.start(t, 0, 4)
    const sub = ctx.createOscillator()
    sub.frequency.setValueAtTime(70, t)
    sub.frequency.exponentialRampToValueAtTime(28, t + 2)
    const sg = ctx.createGain()
    sg.gain.setValueAtTime(0.8, t)
    sg.gain.exponentialRampToValueAtTime(0.001, t + 2.5)
    sub.connect(sg).connect(this.master!)
    sub.start(t)
    sub.stop(t + 2.6)
  }

  /** konuşmacı kimliğinden ses tercihi: önce tam eşleşme, sonra son ek (-CAPT, -FO, -FE, -RT), yoksa kontrolör */
  private prefFor(sp: Speaker): VoicePref {
    if (VOICES[sp]) return VOICES[sp]
    if (sp.endsWith('-CAPT')) return { langs: ['en-US'], pitch: 0.82, rate: 1.05 }
    if (sp.endsWith('-FO')) return { langs: ['en-US'], pitch: 1.08, rate: 1.12 }
    if (sp.endsWith('-FE')) return { langs: ['en-US'], pitch: 0.95, rate: 1.05 }
    if (sp.endsWith('-RT')) return { langs: ['en-US'], pitch: 1.0, rate: 1.08 }
    return { langs: ['en-US'], pitch: 0.92, rate: 1.05 }
  }

  /** irtifa uyarısı "C-chord" gongu (L-1011 tipi; temsili) */
  chime() {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    for (const [f, d] of [
      [523.25, 0],
      [659.25, 0],
      [783.99, 0],
    ]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t + d)
      g.gain.linearRampToValueAtTime(0.09, t + d + 0.02)
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 1.6)
      o.connect(g).connect(this.master!)
      o.start(t + d)
      o.stop(t + d + 1.7)
    }
  }

  /** stick shaker: kumanda kolonunu sarsan motorun takırtısı */
  shaker(sec = 3) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = 28
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 14
    const lg = ctx.createGain()
    lg.gain.value = 0.5
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0, t)
    g.gain.linearRampToValueAtTime(0.22, t + 0.05)
    g.gain.setValueAtTime(0.22, t + sec - 0.1)
    g.gain.linearRampToValueAtTime(0, t + sec)
    lfo.connect(lg).connect(g.gain)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 400
    o.connect(lp).connect(g).connect(this.master!)
    o.start(t)
    lfo.start(t)
    o.stop(t + sec)
    lfo.stop(t + sec)
  }

  /** dile uyan sesler arasından en doğal olanı: Edge "Natural/Online", Chrome "Google", macOS "Premium/Enhanced" */
  private pickVoice(langs: string[], offset = 0) {
    const rank = (v: SpeechSynthesisVoice) => (/natural|neural/i.test(v.name) ? 3 : /online|google|premium|enhanced/i.test(v.name) ? 2 : v.localService ? 0 : 1)
    for (const l of langs) {
      const m = this.voices
        .filter((x) => x.lang.replace('_', '-').toLowerCase().startsWith(l.toLowerCase()))
        .sort((a, b) => rank(b) - rank(a))
      if (m.length) return m[offset % m.length]
    }
    return undefined
  }

  private clip(url: string, radio: boolean, onEnd?: () => void) {
    const el = new Audio(url)
    this.clips.add(el)
    const done = () => {
      this.clips.delete(el)
      onEnd?.()
    }
    if (radio && this.ctx && this.master) {
      // telsiz bandı: 300–3000 Hz
      const src = this.ctx.createMediaElementSource(el)
      const hp = this.ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 300
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 3000
      src.connect(hp).connect(lp).connect(this.master)
    }
    el.onended = done
    el.onerror = done
    el.play().catch(done)
    return el
  }

  /** anlatıcı: bölüm başında hikâyeyi anlatır; bitince onDone. Geri dönen fonksiyon anlatımı keser. */
  narrate(storyId: string, chapterId: string, text: string, onDone: () => void): () => void {
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      clearTimeout(safety)
      onDone()
    }
    // ses kapalıysa ya da konuşma takılırsa: metin uzunluğuna göre bekle
    const est = Math.min(Math.max(text.length * 70, 3500), 16000)
    let safety = setTimeout(finish, this.enabled ? est + 6000 : est)
    if (!this.enabled) return () => ((finished = true), clearTimeout(safety))
    const url = this.manifest[storyId]?.['narr|' + chapterId]
    if (url) {
      const el = this.clip(url, false, finish)
      return () => {
        finished = true
        clearTimeout(safety)
        el.pause()
        this.clips.delete(el)
      }
    }
    if (!('speechSynthesis' in window)) return () => ((finished = true), clearTimeout(safety))
    const u = new SpeechSynthesisUtterance(text)
    const v = this.pickVoice(['tr-TR', 'tr'])
    if (v) {
      u.voice = v
      u.lang = v.lang
    } else u.lang = 'tr-TR'
    u.rate = 1.0
    u.onend = finish
    u.onerror = finish
    speechSynthesis.speak(u)
    return () => {
      finished = true
      clearTimeout(safety)
      speechSynthesis.cancel()
    }
  }

  pauseSpeech() {
    this.clips.forEach((c) => c.pause())
    if ('speechSynthesis' in window) speechSynthesis.pause()
  }

  resumeSpeech() {
    this.clips.forEach((c) => c.play().catch(() => {}))
    if ('speechSynthesis' in window) speechSynthesis.resume()
  }

  speak(line: TranscriptLine, storyId = '') {
    if (!this.enabled || line.channel === 'event') return
    const url = this.manifest[storyId]?.[`${line.speaker}|${line.text}`]
    if (url) {
      const radio = line.channel === 'radio'
      if (radio) this.squelch(0.09, 0.2)
      this.clip(url, radio, radio ? () => this.squelch(0.22, 0.3) : undefined)
      return
    }
    if (!('speechSynthesis' in window)) return
    const pref = this.prefFor(line.speaker)
    const u = new SpeechSynthesisUtterance(line.text.replace(/—|…/g, ', '))
    const v = this.pickVoice(pref.langs)
    if (v) {
      u.voice = v
      u.lang = v.lang
    } else u.lang = pref.langs[0]
    u.pitch = pref.pitch
    u.rate = pref.rate
    u.volume = line.channel === 'radio' ? 0.85 : 1
    const radio = line.channel === 'radio'
    if (radio) {
      this.squelch(0.09, 0.2)
      u.onend = () => this.squelch(0.22, 0.3)
    }
    speechSynthesis.speak(u)
  }

  stopSpeech() {
    this.clips.forEach((c) => c.pause())
    this.clips.clear()
    if ('speechSynthesis' in window) speechSynthesis.cancel()
  }
}

export const audio = new AudioEngine()
