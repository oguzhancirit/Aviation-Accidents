/** Doğrulama seviyesi:
 *  'report'  – resmî raporun/CVR'ın yaygın biçimde alıntılanan içeriği (birincil metinle satır satır karşılaştırma bekliyor)
 *  'approx'  – zaman ya da geometri yaklaşık; sahne için yorumlandı
 *  'unverified' – kesin kaynak bulunamadı */
export type Verification = 'report' | 'approx' | 'unverified'

/** Konuşmacı kimliği: 'TWR', 'KLM-CAPT' … ses seçimi son ekten (-CAPT/-FO/-FE/-RT) yapılır */
export type Speaker = string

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
  /** önceki konuşma sürerken söylenmiş (ör. telsiz okunurken kokpit içi): sırayı beklemeden çalar */
  over?: boolean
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

/** Kamera kipi kimliği; her kazanın kiti kendi kiplerini tanımlar */
export type CameraPreset = string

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
  /** story.photos içindeki fotoğraf sırası; bölümde gösterilir */
  photo?: number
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
  /** transkriptteki konuşmacı kimlikleri → görünen ad ve renk sınıfı */
  speakers: Record<string, { name: string; cls: string }>
  /** Swiss Cheese sekmesinin giriş cümlesi */
  cheeseLead: string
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
