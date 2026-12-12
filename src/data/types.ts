/** Doğrulama seviyesi:
 *  'report'  – resmî raporun/CVR'ın yaygın biçimde alıntılanan içeriği (birincil metinle satır satır karşılaştırma bekliyor)
 *  'approx'  – zaman ya da geometri yaklaşık; sahne için yorumlandı
 *  'unverified' – kesin kaynak bulunamadı */
export type Verification = 'report' | 'approx' | 'unverified'

export type Speaker =
  | 'TWR'
  | 'KLM-RT'
  | 'KLM-CAPT'
  | 'KLM-FO'
  | 'KLM-FE'
  | 'PAA-RT'
  | 'PAA-CAPT'
  | 'PAA-FO'
  | 'PAA-FE'
  | 'EVENT'

export type TranscriptLine = {
  t: number
  time: string
  speaker: Speaker
  channel: 'radio' | 'cockpit' | 'event'
  text: string
  /** orijinal Hollandaca ise İngilizce çevirisi */
  en?: string
  tr: string
  note?: string
  overlap?: boolean
  v: Verification
}

export type Term = {
  id: string
  en: string
  abbr?: string
  tr: string
  def: string
  why: string
  example?: string
}

export type CameraPreset =
  | 'overview'
  | 'apron'
  | 'tower'
  | 'klmFollow'
  | 'panamFollow'
  | 'c3'
  | 'impact'
  | 'klmCockpit'
  | 'panamCockpit'
  | 'top'

export type Chapter = {
  id: string
  title: string
  clock: string
  start: number
  end: number
  camera: CameraPreset
  body: string[]
  terms: string[]
  facts?: { label: string; value: string; v: Verification }[]
  callout?: { kind: 'crm' | 'warning' | 'quote'; title: string; text: string }
}

export type CheeseLayer = {
  layer: string
  holes: { text: string; t?: number }[]
}

export type CrmCard = {
  title: string
  en: string
  moment: string
  t?: number
  better: string
  today: string
}

export type QA = { q: string; a: string[]; phrases?: string[] }

export type QuizItem = {
  q: string
  options: string[]
  answer: number
  why: string
}

export type Source = {
  title: string
  publisher: string
  year: string
  note: string
  url?: string
}

export type Photo = {
  src: string
  caption: string
  author: string
  license: string
  url: string
}

export type AccidentStory = {
  id: string
  chapters: Chapter[]
  transcript: TranscriptLine[]
  terms: Term[]
  cheese: CheeseLayer[]
  crm: CrmCard[]
  changes: { title: string; text: string }[]
  interview: QA[]
  quiz: QuizItem[]
  sources: Source[]
  photos: Photo[]
  people: { aircraft: string; rows: { role: string; name: string; info: string; v: Verification }[] }[]
  stats: { label: string; value: string; v: Verification }[]
  simEnd: number
  impactT: number
}
