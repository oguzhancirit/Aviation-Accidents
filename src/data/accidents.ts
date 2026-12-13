export type LatLon = { lat: number; lon: number }

export type Airport = LatLon & { code: string; name: string }

export const AIRPORTS = {
  AMS: { code: 'AMS', name: 'Amsterdam Schiphol', lat: 52.31, lon: 4.76 },
  LAX: { code: 'LAX', name: 'Los Angeles', lat: 33.94, lon: -118.41 },
  JFK: { code: 'JFK', name: 'New York JFK', lat: 40.64, lon: -73.78 },
  LPA: { code: 'LPA', name: 'Gran Canaria (Las Palmas)', lat: 27.93, lon: -15.39 },
  TFN: { code: 'TFN', name: 'Tenerife Los Rodeos', lat: 28.48, lon: -16.34 },
  MIA: { code: 'MIA', name: 'Miami', lat: 25.79, lon: -80.29 },
  PDX: { code: 'PDX', name: 'Portland', lat: 45.59, lon: -122.6 },
  DCA: { code: 'DCA', name: 'Washington National', lat: 38.85, lon: -77.04 },
  DEN: { code: 'DEN', name: 'Denver Stapleton', lat: 39.77, lon: -104.88 },
  TPA: { code: 'TPA', name: 'Tampa', lat: 27.98, lon: -82.53 },
  FLL: { code: 'FLL', name: 'Fort Lauderdale', lat: 26.07, lon: -80.15 },
} satisfies Record<string, Airport>

export type FlightLeg = {
  from: Airport
  to: Airport
  /** planned but never flown (e.g. original destination) */
  planned?: boolean
}

export type Flight = {
  callsign: string
  number: string
  airline: string
  aircraft: string
  registration: string
  color: string
  legs: FlightLeg[]
}

export type Accident = {
  id: string
  year: number
  date: string
  title: string
  place: string
  site: LatLon
  fatalities: number
  flights: Flight[]
  tagline: string
  /** küre üzerindeki "kaza kartı": akılda kalıcı kısa bilgiler */
  hook?: string
  keyFacts?: { big: string; label: string }[]
  crmTopics: string[]
  locked: boolean
}

export const ACCIDENTS: Accident[] = [
  {
    id: 'eastern-401',
    year: 1972,
    date: '29 Aralık 1972',
    title: 'Eastern Air Lines 401',
    place: 'Florida Everglades, ABD',
    site: { lat: 25.86, lon: -80.6 },
    fatalities: 101,
    flights: [
      {
        callsign: 'Eastern 401',
        number: 'EA401',
        airline: 'Eastern Air Lines',
        aircraft: 'Lockheed L-1011 TriStar',
        registration: 'N310EA',
        color: '#7fb2ff',
        legs: [{ from: AIRPORTS.JFK, to: AIRPORTS.MIA }],
      },
    ],
    tagline: 'Bir gösterge lambasına odaklanan ekip, alçalmayı fark etmedi.',
    hook: 'Burun takımı aşağıda ve kilitliydi; yanan tek şey bir ampuldü. Üç pilot ampulle uğraşırken otopilot irtifayı bıraktı ve TriStar karanlık bataklığa alçaldı.',
    keyFacts: [
      { big: '101', label: 'can kaybı · 75 kişi bataklıkta hayatta kaldı' },
      { big: '1 ampul', label: 'tek teknik arıza: burun takımı gösterge lambası' },
      { big: '0,5 sn', label: 'C-akor irtifa uyarısı; kokpitte kimse tepki vermedi' },
      { big: '900 ft', label: 'kontrolörün ekranında gördüğü irtifa — "işler nasıl gidiyor?"' },
      { big: '4 dk', label: 'NTSB: ekip son 4 dakikada göstergeleri izlemedi' },
      { big: 'CFIT', label: 'uçabilir durumdaki uçak araziye uçuruldu' },
    ],
    crmTopics: ['Görev paylaşımı', 'İzleme (monitoring)', 'Dikkat sabitlenmesi', 'Otomasyon farkındalığı'],
    locked: false,
  },
  {
    id: 'tenerife',
    year: 1977,
    date: '27 Mart 1977',
    title: 'Tenerife — Los Rodeos',
    place: 'Tenerife, Kanarya Adaları, İspanya',
    site: { lat: 28.48, lon: -16.34 },
    fatalities: 583,
    flights: [
      {
        callsign: 'KLM 4805',
        number: 'KL4805',
        airline: 'KLM Royal Dutch Airlines',
        aircraft: 'Boeing 747-206B',
        registration: 'PH-BUF "Rijn"',
        color: '#4fb3ff',
        legs: [
          { from: AIRPORTS.AMS, to: AIRPORTS.LPA, planned: true },
          { from: AIRPORTS.AMS, to: AIRPORTS.TFN },
        ],
      },
      {
        callsign: 'Clipper 1736',
        number: 'PA1736',
        airline: 'Pan American World Airways',
        aircraft: 'Boeing 747-121',
        registration: 'N736PA "Clipper Victor"',
        color: '#ffd166',
        legs: [
          { from: AIRPORTS.LAX, to: AIRPORTS.JFK },
          { from: AIRPORTS.JFK, to: AIRPORTS.LPA, planned: true },
          { from: AIRPORTS.JFK, to: AIRPORTS.TFN },
        ],
      },
    ],
    tagline: 'Havacılık tarihinin en ölümcül kazası. CRM eğitiminin doğuşunu hızlandıran olay.',
    hook: 'Kalkış müsaadesi hiç verilmedi. KLM yine de kalkışa başladı; Pan Am ise sisin içinde, aynı pistteydi.',
    keyFacts: [
      { big: '583', label: 'can kaybı · havacılık tarihinin en ölümcül kazası' },
      { big: '0', label: 'kalkış müsaadesi: "cleared for take-off" hiç söylenmedi' },
      { big: '"OK"', label: 'kokpitte net duyulan son kule kelimesi' },
      { big: '2', label: 'yayın aynı anda: uyarı ıslığa (heterodyne) dönüştü' },
      { big: '3 sn', label: 'mühendisin "Pan Am çıkmadı mı?" sorusu ile kaptanın "Jawel!" yanıtı' },
      { big: '≈ 300 m', label: 'görüş: iki uçak birbirini son saniyelere kadar göremedi' },
    ],
    crmTopics: ['Otorite gradyanı', 'Standart frazeoloji', 'Durumsal farkındalık', 'Zaman baskısı'],
    locked: false,
  },
  {
    id: 'united-173',
    year: 1978,
    date: '28 Aralık 1978',
    title: 'United Airlines 173',
    place: 'Portland, Oregon, ABD',
    site: { lat: 45.5, lon: -122.5 },
    fatalities: 10,
    flights: [
      {
        callsign: 'United 173',
        number: 'UA173',
        airline: 'United Airlines',
        aircraft: 'McDonnell Douglas DC-8-61',
        registration: 'N8082U',
        color: '#9be7a8',
        legs: [
          { from: AIRPORTS.JFK, to: AIRPORTS.DEN },
          { from: AIRPORTS.DEN, to: AIRPORTS.PDX },
        ],
      },
    ],
    tagline: 'İniş takımı sorununa odaklanan kaptan yakıtın bittiğini duymadı.',
    hook: 'Bir saat boyunca takım ışığıyla uğraştılar. Mühendis yakıtı ima etti, kimse "şimdi inmeliyiz" demedi. Kaptan "Neden?" diye sordu; cevap tek kelimeydi: "Yakıt."',
    keyFacts: [
      { big: '≈ 1 sa', label: 'takım aşağıda, 5.000 ft\'te bekleme' },
      { big: '"Fuel."', label: 'kaptanın "Neden?" sorusuna verilen tek kelimelik cevap' },
      { big: '0', label: 'yangın: tanklarda yakıt kalmamıştı' },
      { big: '10', label: 'can kaybı · 189 kişiden 179\'u kurtuldu' },
      { big: 'A-79-47', label: 'NTSB\'nin CRM eğitimini isteyen tavsiyesi' },
      { big: '1981', label: 'United Airlines ilk kapsamlı CRM programını başlattı' },
    ],
    crmTopics: ['Assertiveness (PACE)', 'Yakıt / zaman farkındalığı', 'Katılımcı liderlik', 'Otorite gradyanı'],
    locked: false,
  },
  {
    id: 'air-florida-90',
    year: 1982,
    date: '13 Ocak 1982',
    title: 'Air Florida 90',
    place: 'Washington D.C., ABD',
    site: { lat: 38.87, lon: -77.04 },
    fatalities: 78,
    flights: [
      {
        callsign: 'Palm 90',
        number: 'QH90',
        airline: 'Air Florida',
        aircraft: 'Boeing 737-222',
        registration: 'N62AF',
        color: '#ff9b9b',
        legs: [
          { from: AIRPORTS.DCA, to: AIRPORTS.TPA, planned: true },
          { from: AIRPORTS.TPA, to: AIRPORTS.FLL, planned: true },
        ],
      },
    ],
    tagline: 'Yardımcı pilotun dört uyarısı yumuşak kaldı; buzlanma göz ardı edildi.',
    hook: '"Anti-ice?" — "Off." Kalkış koşusunda yardımcı pilot dört kez "bu doğru değil" dedi, her seferinde daha yumuşak. Kaptan "Evet doğru, işte seksen" dedi. 30 saniye sonra uçak köprüdeydi.',
    keyFacts: [
      { big: '"Off."', label: 'kontrol listesinde motor buz önleme sorusuna verilen cevap' },
      { big: '≈ 49 dk', label: 'buzdan arındırma ile kalkış arasında karda bekleme' },
      { big: '2,04 / 1,70', label: 'EPR: göstergenin okuduğu / motorların gerçekte verdiği' },
      { big: '4×', label: 'yardımcı pilotun itirazı — son cümlesi "Bilmiyorum"' },
      { big: '78', label: 'can kaybı · 74 uçakta + 4 köprüde; 5 kişi kurtuldu' },
      { big: 'Skutnik', label: 'buzlu Potomac\'a atlayıp bir yolcuyu kurtaran yaya' },
    ],
    crmTopics: ['Assertiveness (PACE)', 'Beklenti yanlılığı', 'Kalkışı reddetme', 'Kış operasyonu / temiz uçak'],
    locked: false,
  },
]
