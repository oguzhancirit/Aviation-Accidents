import { useState } from 'react'
import type { AccidentStory } from '../data/types'
import { useStore } from '../store'
import { VBadge } from './AccidentView'

type Sub = 'cheese' | 'crm' | 'changes' | 'interview' | 'quiz' | 'glossary' | 'facts' | 'sources'

const SUBS: { id: Sub; label: string }[] = [
  { id: 'cheese', label: 'Swiss Cheese' },
  { id: 'crm', label: 'CRM dersleri' },
  { id: 'changes', label: 'Ne değişti?' },
  { id: 'interview', label: 'Mülakat' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'glossary', label: 'Sözlük' },
  { id: 'facts', label: 'Künye' },
  { id: 'sources', label: 'Kaynaklar' },
]

function CheeseSvg({ n }: { n: number }) {
  // n katman; deliklerden biri her katmanda hizalı → ok tüm katmanlardan geçer
  const w = 340
  const h = 150
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="cheese-svg" role="img" aria-label="Swiss Cheese modeli">
      <defs>
        <linearGradient id="ch" x1="0" x2="1">
          <stop offset="0" stopColor="#ffd56b" />
          <stop offset="1" stopColor="#f2b53c" />
        </linearGradient>
      </defs>
      {Array.from({ length: n }, (_, i) => {
        const x = 40 + i * 72
        return (
          <g key={i} transform={`translate(${x} 14) skewY(-8)`}>
            <rect width="34" height="118" rx="8" fill="url(#ch)" stroke="#b9862a" />
            <circle cx="17" cy="66" r="7" fill="#0c1424" />
            <circle cx={10 + ((i * 7) % 14)} cy={22 + ((i * 13) % 20)} r="4.5" fill="#0c1424" opacity="0.85" />
            <circle cx={22 - ((i * 5) % 10)} cy={98 - ((i * 11) % 14)} r="5" fill="#0c1424" opacity="0.85" />
          </g>
        )
      })}
      <line x1="6" y1="94" x2={w - 8} y2="58" stroke="#ff5a4f" strokeWidth="3" strokeDasharray="7 5" />
      <polygon points={`${w - 6},57 ${w - 18},52 ${w - 15},64`} fill="#ff5a4f" />
      <text x="6" y="146" fill="#9fb3c8" fontSize="10">
        Tehlike
      </text>
      <text x={w - 60} y="146" fill="#ff8a80" fontSize="10">
        Kaza
      </text>
    </svg>
  )
}

function Quiz({ story }: { story: AccidentStory }) {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const score = Object.entries(answers).filter(([q, a]) => story.quiz[Number(q)].answer === a).length
  const done = Object.keys(answers).length === story.quiz.length
  return (
    <div className="quiz">
      <div className="quiz-score">
        {Object.keys(answers).length}/{story.quiz.length} yanıtlandı · <b>{score} doğru</b>
        {done && (
          <button className="ghost small" onClick={() => setAnswers({})}>
            Tekrar çöz
          </button>
        )}
      </div>
      {story.quiz.map((q, i) => {
        const a = answers[i]
        return (
          <div key={i} className="qcard">
            <div className="q">
              {i + 1}. {q.q}
            </div>
            <div className="opts">
              {q.options.map((o, j) => (
                <button
                  key={j}
                  disabled={a !== undefined}
                  className={a === undefined ? '' : j === q.answer ? 'right' : j === a ? 'wrong' : 'dim'}
                  onClick={() => setAnswers({ ...answers, [i]: j })}
                >
                  {o}
                </button>
              ))}
            </div>
            {a !== undefined && <div className={`why ${a === q.answer ? 'ok' : 'no'}`}>{q.why}</div>}
          </div>
        )
      })}
    </div>
  )
}

export default function Learn({ story }: { story: AccidentStory }) {
  const [sub, setSub] = useState<Sub>('cheese')
  const [open, setOpen] = useState<number | null>(0)
  const setSimT = useStore((s) => s.setSimT)
  const setCam = useStore((s) => s.setCameraOverride)
  const jump = (t?: number) => {
    if (t === undefined) return
    useStore.getState().setPlaying(false)
    setSimT(t)
    setCam('overview')
  }

  return (
    <div className="learn">
      <div className="subtabs">
        {SUBS.map((s) => (
          <button key={s.id} className={sub === s.id ? 'on' : ''} onClick={() => setSub(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      {sub === 'cheese' && (
        <div>
          <p className="lead">
            James Reason'ın modeli: her savunma katmanında "delikler" vardır. Tenerife'de dört katmanın delikleri aynı anda hizalandı. Zamanı olan maddelere tıklayarak o
            ana gidebilirsin.
          </p>
          <CheeseSvg n={story.cheese.length} />
          {story.cheese.map((l, i) => (
            <div key={l.layer} className="layer">
              <div className="layer-h">
                <span className="num">{i + 1}</span>
                {l.layer}
              </div>
              <ul>
                {l.holes.map((h) => (
                  <li key={h.text} className={h.t !== undefined ? 'link' : ''} onClick={() => jump(h.t)}>
                    {h.text}
                    {h.t !== undefined && <span className="go">▶</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="callout crm">
            <b>Mülakat cümlesi</b>
            <p>"Tek bir katmandaki tek bir delik kapansaydı (örneğin mühendis ısrar etseydi ya da kule 'hold position' deseydi) zincir kırılabilirdi."</p>
          </div>
        </div>
      )}

      {sub === 'crm' && (
        <div className="cards">
          {story.crm.map((c) => (
            <div key={c.title} className="crm-card">
              <div className="crm-h">
                <b>{c.title}</b>
                <span>{c.en}</span>
              </div>
              <div className="crm-row">
                <span className="lbl red">Kazadaki an</span>
                <p>
                  {c.moment}{' '}
                  {c.t !== undefined && (
                    <button className="link-btn" onClick={() => jump(c.t)}>
                      ▶ sahneye git
                    </button>
                  )}
                </p>
              </div>
              <div className="crm-row">
                <span className="lbl green">Ne yapılmalıydı</span>
                <p>{c.better}</p>
              </div>
              <div className="crm-row">
                <span className="lbl blue">Bugün</span>
                <p>{c.today}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === 'changes' && (
        <div className="cards">
          {story.changes.map((c) => (
            <div key={c.title} className="change">
              <b>{c.title}</b>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      )}

      {sub === 'interview' && (
        <div className="cards">
          {story.interview.map((q, i) => (
            <div key={q.q} className={`qa ${open === i ? 'open' : ''}`}>
              <button className="qa-q" onClick={() => setOpen(open === i ? null : i)}>
                <span>“{q.q}”</span>
                <span>{open === i ? '−' : '+'}</span>
              </button>
              {open === i && (
                <div className="qa-a">
                  {q.a.map((p, j) => (
                    <p key={j}>{p}</p>
                  ))}
                  {q.phrases && (
                    <div className="chips">
                      {q.phrases.map((p) => (
                        <span key={p} className="chip">
                          {p}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {sub === 'quiz' && <Quiz story={story} />}

      {sub === 'glossary' && (
        <div className="glossary">
          {story.terms.map((t) => (
            <div key={t.id} className="gl">
              <div className="gl-h">
                <b>{t.en}</b>
                <span>{t.tr}</span>
              </div>
              {t.abbr && <div className="term-abbr">{t.abbr}</div>}
              <p>{t.def}</p>
              <p className="muted">↳ {t.why}</p>
            </div>
          ))}
        </div>
      )}

      {sub === 'facts' && (
        <div>
          <dl className="facts">
            {story.stats.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>
                  {s.value} <VBadge v={s.v} />
                </dd>
              </div>
            ))}
          </dl>
          {story.people.map((p) => (
            <div key={p.aircraft} className="crew">
              <b>{p.aircraft}</b>
              {p.rows.map((r) => (
                <div key={r.name} className="crew-row col">
                  <span>
                    {r.role}: <b>{r.name}</b>
                  </span>
                  <span className="muted">{r.info}</span>
                </div>
              ))}
            </div>
          ))}
          {story.photos.length > 0 && (
            <div className="photos">
              {story.photos.map((p) => (
                <figure key={p.src}>
                  <img src={p.src} alt={p.caption} loading="lazy" />
                  <figcaption>
                    {p.caption}
                    <br />
                    <a href={p.url} target="_blank" rel="noreferrer">
                      {p.author} · {p.license}
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      )}

      {sub === 'sources' && (
        <div className="sources">
          <div className="callout warning">
            <b>Doğrulama notu</b>
            <p>
              Anlatım, aşağıdaki resmî raporların yaygın biçimde alıntılanan bulgularına ve CVR transkriptine dayanır. "≈ yaklaşık" işaretli saatler ±1–2 s, havalimanı
              geometrisi şematiktir. "doğrulanmadı" işaretli bilgi birincil kaynakla teyit edilememiştir.
            </p>
          </div>
          <ol>
            {story.sources.map((s) => (
              <li key={s.title}>
                <b>{s.title}</b>
                <div>
                  {s.publisher} · {s.year}
                </div>
                <div className="muted">{s.note}</div>
                {s.url && (
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.url}
                  </a>
                )}
              </li>
            ))}
          </ol>
          <div className="muted small">Dünya dokusu: NASA Blue Marble (kamu malı), three-globe örnek dokuları (MIT). 3D modeller bu proje için kodla üretildi.</div>
        </div>
      )}
    </div>
  )
}
