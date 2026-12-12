import { useEffect, useMemo, useRef, useState } from 'react'
import { tenerife } from '../data/tenerife'
import type { AccidentStory, CameraPreset, Term, Verification } from '../data/types'
import { fmtClock } from '../lib/geo'
import { useStore } from '../store'
import { klmState, panamState, visibility } from './paths'
import Scene3D from './Scene3D'
import Learn from './Learn'
import CockpitFrame from './CockpitFrame'
import { SoundButton, useAudioDirector, useSoundOn } from './AudioDirector'

const STORIES: Record<string, AccidentStory> = { tenerife }

export function VBadge({ v }: { v: Verification }) {
  if (v === 'report') return null
  return (
    <span className={`vbadge ${v}`} title={v === 'approx' ? 'Zaman/geometri yaklaşık' : 'Birincil kaynakla doğrulanamadı'}>
      {v === 'approx' ? '≈ yaklaşık' : 'doğrulanmadı'}
    </span>
  )
}

const SPEAKER: Record<string, { name: string; cls: string }> = {
  TWR: { name: 'Kule', cls: 'twr' },
  'KLM-RT': { name: 'KLM 4805 (telsiz)', cls: 'klm' },
  'KLM-CAPT': { name: 'KLM Kaptan', cls: 'klm' },
  'KLM-FO': { name: 'KLM F/O', cls: 'klm' },
  'KLM-FE': { name: 'KLM F/E', cls: 'klm' },
  'PAA-RT': { name: 'Clipper 1736 (telsiz)', cls: 'pan' },
  'PAA-CAPT': { name: 'Pan Am Kaptan', cls: 'pan' },
  'PAA-FO': { name: 'Pan Am F/O', cls: 'pan' },
  'PAA-FE': { name: 'Pan Am F/E', cls: 'pan' },
  EVENT: { name: 'Olay', cls: 'evt' },
}

const CAMS: { id: CameraPreset; label: string }[] = [
  { id: 'top', label: 'Kuşbakışı' },
  { id: 'overview', label: 'Genel' },
  { id: 'tower', label: 'Kule' },
  { id: 'apron', label: 'Apron' },
  { id: 'klmFollow', label: 'KLM takip' },
  { id: 'panamFollow', label: 'Pan Am takip' },
  { id: 'klmCockpit', label: 'KLM kokpit' },
  { id: 'panamCockpit', label: 'Pan Am kokpit' },
]

function TermCard({ term, onClose }: { term: Term; onClose: () => void }) {
  return (
    <div className="term-card" role="dialog">
      <button className="x" onClick={onClose} aria-label="Kapat">
        ×
      </button>
      <div className="term-en">{term.en}</div>
      {term.abbr && <div className="term-abbr">{term.abbr}</div>}
      <div className="term-tr">{term.tr}</div>
      <p>{term.def}</p>
      <div className="term-why">
        <b>Bu sahnede neden önemli?</b>
        <p>{term.why}</p>
      </div>
      {term.example && <div className="term-ex">{term.example}</div>}
    </div>
  )
}

function Transcript({ story }: { story: AccidentStory }) {
  const simT = useStore((s) => s.simT)
  const setSimT = useStore((s) => s.setSimT)
  const box = useRef<HTMLDivElement>(null)
  const current = useMemo(() => {
    let idx = -1
    story.transcript.forEach((l, i) => {
      if (l.t <= simT + 0.01) idx = i
    })
    return idx
  }, [simT, story])
  useEffect(() => {
    const el = box.current?.querySelector(`[data-i="${current}"]`) as HTMLElement | null
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop - box.current.clientHeight / 2, behavior: 'smooth' })
  }, [current])
  return (
    <div className="transcript" ref={box}>
      <div className="tr-head">
        CVR / ATC transkripti <span className="muted">GMT · tıkla: o ana git</span>
      </div>
      {story.transcript.map((l, i) => {
        const sp = SPEAKER[l.speaker]
        return (
          <div
            key={i}
            data-i={i}
            className={`tline ${sp.cls} ${l.channel} ${i === current ? 'now' : ''} ${l.t > simT ? 'future' : ''} ${l.overlap ? 'overlap' : ''}`}
            onClick={() => setSimT(l.t)}
          >
            <div className="tmeta">
              <span className="ttime">{l.time}</span>
              <span className="tspk">{sp.name}</span>
              <span className="tch">{l.channel === 'radio' ? '📻' : l.channel === 'cockpit' ? 'CVR' : ''}</span>
              <VBadge v={l.v} />
            </div>
            <div className="ttext">“{l.text}”</div>
            {l.en && <div className="ten">EN: {l.en}</div>}
            <div className="ttr">{l.tr}</div>
            {l.note && i === current && <div className="tnote">{l.note}</div>}
          </div>
        )
      })}
    </div>
  )
}

/** 747 ön cam çerçevesi (kaptan koltuğundan) */
function TenerifeCockpit() {
  const cam = useStore((s) => s.cameraOverride ?? s.camera)
  const t = useStore((s) => Math.round(s.simT * 4) / 4)
  if (cam !== 'klmCockpit' && cam !== 'panamCockpit') return null
  const s = cam === 'klmCockpit' ? klmState(t) : panamState(t)
  return (
    <CockpitFrame
      data={{ label: cam === 'klmCockpit' ? 'KLM 4805 · B747-206B' : 'Pan Am 1736 · B747-121', ias: s.speedKt, alt: 2073, pitch: s.pitch, roll: s.roll }}
    />
  )
}

function SlowMoBadge() {
  const on = useStore((s) => s.playing && s.speed === 1 && s.simT > tenerife.impactT - 7 && s.simT < tenerife.impactT + 3)
  return on ? <div className="slowmo">AĞIR ÇEKİM ×0,5</div> : null
}

function useImpactShake(story: AccidentStory) {
  useEffect(() =>
    useStore.subscribe((s, p) => {
      if (s.playing && p.simT < story.impactT && s.simT >= story.impactT) {
        const el = document.querySelector('.accident-view .scene-wrap')
        el?.classList.remove('shake')
        void (el as HTMLElement | null)?.offsetWidth
        el?.classList.add('shake')
      }
    }),
  [story])
}

function Hud() {
  const simT = useStore((s) => s.simT)
  const k = klmState(simT)
  const p = panamState(simT)
  const gap = Math.max(0, Math.round(Math.hypot(k.x - p.x, k.z - p.z)))
  return (
    <div className="hud">
      <div>
        <span className="hl">Saat</span>
        <b>{fmtClock(simT)}Z</b>
      </div>
      <div>
        <span className="hl">Görüş</span>
        <b>≈ {Math.round(visibility(simT) / 10) * 10} m</b>
      </div>
      <div>
        <span className="hl klm">KLM</span>
        <b>{k.speedKt > 1 ? `${Math.round(k.speedKt)} kt` : '—'}</b>
      </div>
      <div>
        <span className="hl">Mesafe</span>
        <b>{simT > 690 - 40 && k.broken ? '—' : `${gap} m`}</b>
      </div>
    </div>
  )
}

function Timeline({ story }: { story: AccidentStory }) {
  const { simT, playing, speed, setSimT, setPlaying, setSpeed } = useStore()
  const max = story.simEnd
  const marks = story.chapters.filter((c) => c.end > c.start)
  return (
    <div className="timeline">
      <button className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Duraklat' : 'Oynat'}>
        {playing ? '❚❚' : '▶'}
      </button>
      <div className="tl-track">
        <input
          type="range"
          min={0}
          max={max}
          step={0.1}
          value={simT}
          onChange={(e) => {
            setPlaying(false)
            setSimT(Number(e.target.value))
          }}
          aria-label="Zaman çizelgesi"
        />
        <div className="tl-marks">
          {marks.map((c) => (
            <span key={c.id} style={{ left: `${(c.start / max) * 100}%` }} title={c.title} />
          ))}
          <span className="impact" style={{ left: `${(story.impactT / max) * 100}%` }} title="Çarpışma 17:06:50" />
        </div>
        <div className="tl-labels">
          <span>16:56</span>
          <span>17:00</span>
          <span>17:04</span>
          <span className="red">17:06:50</span>
        </div>
      </div>
      <div className="speeds">
        {[1, 4, 16].map((s) => (
          <button key={s} className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>
    </div>
  )
}

export default function AccidentView({ active = true }: { active?: boolean }) {
  const story = STORIES[useStore.getState().selectedId ?? 'tenerife'] ?? tenerife
  const { chapter, goChapter, backToGlobe, cameraOverride, setCameraOverride, camera } = useStore()
  const [tab, setTab] = useState<'story' | 'learn' | 'cvr'>('story')
  const [term, setTerm] = useState<Term | null>(null)
  const ch = story.chapters[chapter]
  useImpactShake(story)
  const soundOn = useSoundOn()
  useAudioDirector(story, active && soundOn)
  const termsById = useMemo(() => Object.fromEntries(story.terms.map((t) => [t.id, t])), [story])

  useEffect(() => {
    if (!active) return
    const c = story.chapters[0]
    goChapter(0, c.start, c.end, c.camera)
    setTab('story')
  }, [story, goChapter, active])

  const go = (i: number) => {
    const c = story.chapters[i]
    if (!c) return
    setTerm(null)
    goChapter(i, c.start, c.end, c.camera)
    document.querySelector('.story-body')?.scrollTo({ top: 0 })
  }

  return (
    <div className="accident-view">
      <div className="scene-wrap">
        <Scene3D active={active} />
        <Hud />
        <TenerifeCockpit />
        <SlowMoBadge />
        <div className="cam-bar">
          {CAMS.map((c) => (
            <button key={c.id} className={(cameraOverride ?? camera) === c.id ? 'on' : ''} onClick={() => setCameraOverride(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="schematic-note">Havalimanı yerleşimi şematiktir · çıkış aralıkları yaklaşık</div>
      </div>

      <header className="topbar">
        <button className="back" onClick={backToGlobe}>
          ← Küre
        </button>
        <div className="tb-title">
          <b>KLM 4805 · Pan Am 1736</b>
          <span>Tenerife Los Rodeos · 27 Mart 1977</span>
        </div>
        <SoundButton />
      </header>

      <aside className="panel story-panel">
        <nav className="tabs">
          <button className={tab === 'story' ? 'on' : ''} onClick={() => setTab('story')}>
            Hikâye
          </button>
          <button className={`only-mobile ${tab === 'cvr' ? 'on' : ''}`} onClick={() => setTab('cvr')}>
            CVR/ATC
          </button>
          <button className={tab === 'learn' ? 'on' : ''} onClick={() => setTab('learn')}>
            Analiz ve mülakat
          </button>
        </nav>

        {tab === 'story' && (
          <div className="story-body">
            <div className="ch-nav">
              <span className="ch-count">
                Bölüm {chapter + 1}/{story.chapters.length}
              </span>
              <div className="dots">
                {story.chapters.map((c, i) => (
                  <button key={c.id} className={i === chapter ? 'on' : i < chapter ? 'done' : ''} onClick={() => go(i)} title={c.title} aria-label={c.title} />
                ))}
              </div>
            </div>
            <div className="ch-clock">{ch.clock}</div>
            <h2>{ch.title}</h2>
            {ch.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {ch.facts && (
              <dl className="facts">
                {ch.facts.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>
                      {f.value} <VBadge v={f.v} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {ch.callout && (
              <div className={`callout ${ch.callout.kind}`}>
                <b>{ch.callout.title}</b>
                <p>{ch.callout.text}</p>
              </div>
            )}
            <div className="terms">
              <div className="sec-title">Bu sahnede öğren</div>
              <div className="chips">
                {ch.terms.map((id) => {
                  const t = termsById[id]
                  if (!t) return null
                  return (
                    <button key={id} className={`chip term ${term?.id === id ? 'on' : ''}`} onClick={() => setTerm(term?.id === id ? null : t)}>
                      {t.en}
                      {t.abbr && t.abbr.length < 6 ? ` (${t.abbr})` : ''}
                    </button>
                  )
                })}
              </div>
              {term && <TermCard term={term} onClose={() => setTerm(null)} />}
            </div>
            {chapter === 0 && (
              <div className="people">
                {story.people.map((p) => (
                  <div key={p.aircraft} className="crew">
                    <b>{p.aircraft}</b>
                    {p.rows.map((r) => (
                      <div key={r.name} className="crew-row">
                        <span>{r.role}</span>
                        <span>{r.name}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
            <div className="ch-buttons">
              <button disabled={chapter === 0} onClick={() => go(chapter - 1)}>
                ← Önceki
              </button>
              {ch.end > ch.start && (
                <button onClick={() => go(chapter)} className="ghost">
                  ↺ Sahneyi tekrar oynat
                </button>
              )}
              {chapter < story.chapters.length - 1 ? (
                <button className="primary" onClick={() => go(chapter + 1)}>
                  Sonraki →
                </button>
              ) : (
                <button className="primary" onClick={() => setTab('learn')}>
                  Analize geç →
                </button>
              )}
            </div>
          </div>
        )}
        {tab === 'cvr' && <Transcript story={story} />}
        {tab === 'learn' && <Learn story={story} />}
      </aside>

      <aside className="panel cvr-panel">
        <Transcript story={story} />
      </aside>

      <Timeline story={story} />
    </div>
  )
}
