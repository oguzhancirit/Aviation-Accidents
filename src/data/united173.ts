import type { AccidentStory, TranscriptLine } from './types'

/** "18:13:21" → sim saniyesi (0 = 17:05:00 PST) */
export const U = (hms: string) => {
  const [h, m, s] = hms.split(':').map(Number)
  return h * 3600 + m * 60 + (s || 0) - (17 * 3600 + 5 * 60)
}

const L = (
  time: string,
  speaker: TranscriptLine['speaker'],
  text: string,
  tr: string,
  extra: Partial<TranscriptLine> = {},
): TranscriptLine => ({
  t: U(time),
  time,
  speaker,
  channel: speaker === 'EVENT' ? 'event' : /RT$|TWR$|APP$/.test(speaker) ? 'radio' : 'cockpit',
  text,
  tr,
  v: 'report',
  ...extra,
})

const transcript: TranscriptLine[] = [
  L('17:09:00', 'EVENT', 'İniş takımı indirildi — gümbürtü', 'Takım indirilirken sert bir gümbürtü, titreşim ve sağa yalpalama hissedilir. Sağ ana takımın "aşağıda ve kilitli" yeşil ışığı yanmaz.', {
    v: 'approx',
    note: 'Saat raporda "yaklaşık 17:09" olarak geçer.',
  }),
  L('17:12:00', 'EVENT', 'Beklemeye giriş', 'Ekip yaklaşmayı bırakır; Portland\'ın güneydoğusunda 5.000 ft\'te beklemeye (holding) alınır. Takım aşağıda kalır; bu, yakıt tüketimini artırır.', {
    v: 'approx',
  }),
  L('17:38:00', 'EVENT', 'Kabin hazırlığı', 'Kaptan, olası bir acil iniş ve tahliye için kabin ekibiyle hazırlıkları konuşur. Uçuş mühendisi yakıt durumunu takip eder.', {
    v: 'approx',
  }),
  L('17:50:30', 'UAL-FE', 'Fifteen minutes is gonna — really run us low on fuel here.', 'On beş dakika… yakıtımızı gerçekten çok azaltacak.', {
    note: 'Kaptan kabin hazırlığı için "10–15 dakika daha" demişti. Mühendis endişesini yorum olarak söyler, net bir talebe dönüştürmez.',
  }),
  L('18:01:00', 'EVENT', 'İniş kararı', 'Kaptan yaklaşma için dönmeye karar verir. Yakıt artık kritik düzeydedir; ekipte kimse "yakıtımız X dakika yeter" diye net bir sınır koymamıştır.', {
    v: 'approx',
  }),
  L('18:06:40', 'EVENT', 'No.4 motor durdu', 'Yardımcı pilot "I think you just lost number four" der: dört numaralı motor yakıtsızlıktan söner. Uçak havaalanına doğru dönmektedir.'),
  L('18:06:46', 'UAL-FO', "We're going to lose an engine…", 'Bir motoru kaybedeceğiz…'),
  L('18:06:46', 'UAL-CAPT', 'Why?', 'Neden?'),
  L('18:06:49', 'UAL-FO', "We're losing an engine.", 'Bir motoru kaybediyoruz.'),
  L('18:06:49', 'UAL-CAPT', 'Why?', 'Neden?'),
  L('18:06:49', 'UAL-FO', 'Fuel.', 'Yakıt.', { note: 'Kaptanın "neden" sorusu, yakıt durumunu hâlâ zihninde canlandıramadığını gösterir.' }),
  L('18:13:21', 'UAL-FE', "We've lost two engines, guys.", 'İki motoru kaybettik, arkadaşlar.'),
  L('18:13:38', 'UAL-CAPT', "They're all going. We can't make Troutdale.", 'Hepsi gidiyor. Troutdale\'e yetişemeyiz.', {
    note: 'Troutdale: Portland\'ın doğusundaki küçük havaalanı.',
  }),
  L('18:13:40', 'UAL-FO', "We can't make anything.", 'Hiçbir yere yetişemeyiz.'),
  L('18:13:46', 'UAL-CAPT', 'Okay, declare a mayday.', 'Tamam, mayday ilan et.'),
  L(
    '18:13:50',
    'UAL-RT',
    "Portland tower, United one seventy three heavy, Mayday. We're — the engines are flaming out, we're going down, we're not going to be able to make the airport.",
    'Portland kule, United 173 heavy, Mayday. Motorlar sönüyor, alçalıyoruz, havaalanına ulaşamayacağız.',
  ),
  L('18:15:00', 'EVENT', 'Çarpışma', 'Uçak, PDX\'in yaklaşık 6 NM doğu-güneydoğusunda ağaçlık bir yerleşim alanına iner; ağaçlara ve iki boş eve çarpar. Yakıt kalmadığı için yangın çıkmaz.', {
    v: 'approx',
  }),
]

export const united173: AccidentStory = {
  id: 'united-173',
  speakers: {
    'PDX-APP': { name: 'Portland Yaklaşma', cls: 'twr' },
    'PDX-TWR': { name: 'Portland Kule', cls: 'twr' },
    'UAL-RT': { name: 'United 173 (telsiz)', cls: 'pan' },
    'UAL-CAPT': { name: 'Kaptan McBroom', cls: 'pan' },
    'UAL-FO': { name: 'F/O Beebe', cls: 'pan' },
    'UAL-FE': { name: 'F/E Mendenhall', cls: 'pan' },
    EVENT: { name: 'Olay', cls: 'evt' },
  },
  cheeseLead: 'United 173\'te sorun takım değil, saatti: bir saatlik beklemede yakıt bitti, uyarılar kaptana ulaşmadı.',
  simEnd: U('18:15:50'),
  impactT: U('18:15:00'),
  transcript,
  stats: [
    { label: 'Uçaktakiler', value: '189 (181 yolcu + 8 ekip)', v: 'report' },
    { label: 'Can kaybı', value: '10 (8 yolcu, uçuş mühendisi, bir kabin memuru)', v: 'report' },
    { label: 'Bekleme süresi', value: '≈ 1 saat, 5.000 ft, takım aşağıda', v: 'approx' },
    { label: 'Yangın', value: 'Yok — tanklar boştu', v: 'report' },
    { label: 'Yer', value: 'PDX\'in ≈ 6 NM DGD\'si, ağaçlık banliyö', v: 'report' },
    { label: 'Takım', value: 'Muhtemelen aşağıda ve kilitliydi; gösterge sistemi hasarlıydı', v: 'approx' },
  ],
  people: [
    {
      aircraft: 'United Airlines 173 · McDonnell Douglas DC-8-61 · N8082U',
      rows: [
        { role: 'Kaptan', name: 'Malburn A. McBroom', info: 'Çok deneyimli, kıdemli bir kaptan. Hayatta kaldı.', v: 'report' },
        { role: 'Yardımcı pilot (F/O)', name: 'Roderick D. Beebe', info: 'Yakıt kaybını kaptana söyleyen pilot. Hayatta kaldı.', v: 'report' },
        { role: 'Uçuş mühendisi (F/E)', name: 'Forrest E. Mendenhall', info: 'Yakıt durumunu izleyen ekip üyesi. Kazada hayatını kaybetti.', v: 'report' },
      ],
    },
  ],
  chapters: [
    {
      id: 'flight',
      title: 'Denver\'dan Portland\'a',
      clock: '14:47 MST – 17:05 PST',
      start: 0,
      end: 0,
      camera: 'map',
      body: [
        '28 Aralık 1978. United Airlines 173, New York JFK\'dan Denver üzerinden Portland\'a uçan tarifeli seferdir. Uçak bir McDonnell Douglas DC-8-61; kokpitte kaptan, yardımcı pilot ve uçuş mühendisinden oluşan üç kişilik ekip vardır.',
        'Denver\'dan Portland\'a planlanan yakıt, kurallara uygun yedek ve bekleme yakıtını içerir. Uçuş sorunsuz geçer; akşam karanlığında Portland\'a yaklaşma başlar.',
      ],
      terms: ['dc8', 'fuel-reserve'],
      facts: [
        { label: 'Rota', value: 'JFK → Denver → Portland', v: 'report' },
        { label: 'Uçak', value: 'DC-8-61 · N8082U', v: 'report' },
        { label: 'Koşullar', value: 'Gece; görüş iyi', v: 'approx' },
      ],
    },
    {
      id: 'gear',
      title: 'Bir gümbürtü ve sönük ışık',
      clock: '≈ 17:09',
      start: 0,
      end: U('17:12:00'),
      camera: 'chase',
      body: [
        'Yaklaşmada takım indirilir. Sert bir gümbürtü duyulur, uçak titrer ve sağa yalpalar. Sağ ana takımın yeşil ışığı yanmaz.',
        'Sonradan anlaşılır ki sağ ana takımın hareket silindirinde korozyon vardır; takım kontrolsüz biçimde serbest düşmüş ve gösterge sistemini hasarlamıştır. Takım muhtemelen aşağıda ve kilitlidir.',
        'Ekip yaklaşmayı bırakır ve sorunu incelemek için beklemeye girmek ister. Bu, Eastern 401\'deki gibi doğru bir ilk karardır.',
      ],
      terms: ['gear-indication', 'holding'],
    },
    {
      id: 'hold',
      title: 'Beklemede bir saat',
      clock: '17:12 – 18:01',
      start: U('17:12:00'),
      end: U('17:38:00'),
      camera: 'map',
      body: [
        'Uçak Portland\'ın güneydoğusunda 5.000 ft\'te bekleme paterni uçar. Takım aşağıdadır; bu yüzden sürtünme ve yakıt tüketimi artar.',
        'Ekip takım için kontrol listelerini uygular, şirketin bakım birimiyle konuşur ve takımın kilitli olup olmadığını anlamaya çalışır. Kaptanın dikkati, acil iniş ve tahliye hazırlığına yoğunlaşır.',
        'Zaman çizelgesini 60× hızda izle: bekleme sırasında saat ilerlerken yakıt sessizce azalır.',
      ],
      terms: ['holding', 'fixation', 'time-awareness'],
      callout: {
        kind: 'crm',
        title: 'Görünmeyen tehdit: zaman',
        text: 'Takım sorunu görünür ve somuttu. Yakıt ise sessizce azalan bir sayıydı. Kritik soru "Yakıtımız kaç dakika yeter?" hiç net biçimde sorulmadı.',
      },
    },
    {
      id: 'prep',
      title: 'Kabin hazırlığı',
      clock: '≈ 17:38 – 17:50',
      start: U('17:38:00'),
      end: U('17:50:00'),
      camera: 'cockpit',
      body: [
        'Kaptan, kabin ekibinin acil iniş ve tahliye hazırlığını tamamlamasını ister ve hazırlık için yaklaşık 10–15 dakika daha öngörür.',
        'Kaptan bu kararı verirken yakıtın o süreye yetip yetmeyeceğini hesaplamaz. Hazırlığın mükemmel olması, zamanın tükenmesinden daha önemli görünür.',
      ],
      terms: ['fixation', 'leadership'],
    },
    {
      id: 'fuel',
      title: 'Söylenen ama duyulmayan',
      clock: '≈ 17:50 – 18:03',
      start: U('17:50:00'),
      end: U('18:06:40'),
      camera: 'cockpit',
      body: [
        'Uçuş mühendisi ve yardımcı pilot yakıtın azaldığını birkaç kez dile getirir: "On beş dakika yakıtımızı gerçekten azaltacak." Ama bu sözler ima düzeyinde kalır; "Şimdi inmeliyiz" diye net bir talep yoktur.',
        'Kaptan güçlü ve deneyimli bir liderdir; ekip onun kararını sorgulamakta zorlanır. Bu, dik bir otorite gradyanının klasik örneğidir.',
        'Sonunda kaptan inişe dönmeye karar verir. Ancak yakıt artık yaklaşmayı tamamlamaya yetmeyecektir.',
      ],
      terms: ['assertiveness', 'pace', 'authority-gradient'],
      callout: {
        kind: 'warning',
        title: 'PACE ile nasıl söylenirdi?',
        text: 'Probe: "Yakıtımız kaç dakika yeter?" · Alert: "Kaptan, yakıt 15 dakikanın altında." · Challenge: "Hazırlık bitmese de şimdi inmeliyiz." · Emergency: "Yakıt acil durumu — yaklaşmaya dönüyorum, MAYDAY FUEL."',
      },
    },
    {
      id: 'engine',
      title: '"Why?" — "Fuel."',
      clock: '18:06:40',
      start: U('18:06:40'),
      end: U('18:13:21'),
      camera: 'chase',
      body: [
        'Yardımcı pilot bir motoru kaybetmek üzere olduklarını söyler. Kaptan "Neden?" diye sorar. Cevap tek kelimedir: "Yakıt."',
        'Dört numaralı motor söner. Bu andan itibaren ekip havaalanına yetişmeye çalışır; ama yakıt sistemindeki kalan yakıt dağılımı tüm motorları beslemeye yetmez.',
      ],
      terms: ['fuel-exhaustion', 'sa'],
      callout: {
        kind: 'quote',
        title: 'Tek kelimelik özet',
        text: 'Kaptanın "Neden?" sorusu, bir saat boyunca yakıt bilgisinin ona ulaşmadığını gösterir. Bilgi kokpitte vardı; ortak bir zihinsel modele dönüşmedi.',
      },
    },
    {
      id: 'mayday',
      title: '"We can\'t make anything"',
      clock: '18:13',
      start: U('18:13:21'),
      end: U('18:15:00'),
      camera: 'profile',
      body: [
        'Mühendis iki motorun daha durduğunu bildirir. Kaptan "Hepsi gidiyor. Troutdale\'e yetişemeyiz" der. Yardımcı pilotun cevabı: "Hiçbir yere yetişemeyiz."',
        'Yardımcı pilot Mayday ilan eder. Kaptan, motorsuz kalan uçağı karanlıkta açık bir alan arayarak süzülüşle indirmeye çalışır.',
      ],
      terms: ['mayday-fuel'],
    },
    {
      id: 'impact',
      title: 'Ağaçlık banliyö',
      clock: '18:15',
      start: U('18:15:00'),
      end: U('18:15:30'),
      camera: 'crash',
      body: [
        'Uçak, havaalanının yaklaşık 6 NM doğu-güneydoğusunda ağaçlık bir yerleşim alanına iner. Ağaçları devirir, iki boş eve çarpar ve gövde parçalanır.',
        'Tanklarda yakıt kalmadığı için yangın çıkmaz. Kaptanın son anlardaki kontrollü süzülüşü ve yangın olmaması, 189 kişiden 179\'unun hayatta kalmasını sağlar.',
      ],
      terms: ['fuel-exhaustion'],
    },
    {
      id: 'rescue',
      title: 'Sonuç',
      clock: '18:15 –',
      start: U('18:15:30'),
      end: U('18:15:50'),
      camera: 'crash',
      body: [
        'Kazada 10 kişi hayatını kaybeder: sekiz yolcu, uçuş mühendisi Forrest Mendenhall ve bir kabin memuru.',
        'Takımın gerçekten aşağıda olduğu, yani uçağın büyük olasılıkla normal biçimde inebileceği sonradan anlaşılır.',
      ],
      terms: [],
    },
    {
      id: 'why',
      title: 'Neden oldu? Ve CRM\'in doğuşu',
      clock: 'NTSB-AAR-79-7',
      start: U('18:15:50'),
      end: U('18:15:50'),
      camera: 'map',
      body: [
        'NTSB olası nedeni şöyle açıkladı: Kaptan yakıt durumunu düzgün izlemedi; düşük yakıta ve ekibin uyarılarına doğru tepki vermedi. Bu, tüm motorlarda yakıt tükenmesine yol açtı. Dikkati takım arızası ve acil iniş hazırlığına odaklanmıştı.',
        'Katkı faktörü: Diğer iki ekip üyesi ya yakıt durumunun kritikliğini tam kavramadı ya da endişesini kaptana başarıyla iletemedi.',
        'NTSB, A-79-47 tavsiyesiyle FAA\'dan havayollarının ekiplerine "flightdeck resource management" eğitimi vermesini istedi: kaptanlar için katılımcı liderlik, diğer ekip üyeleri için iddialı iletişim (assertiveness). United Airlines 1981\'de ilk kapsamlı CRM programını başlattı.',
      ],
      terms: ['crm', 'swiss', 'assertiveness'],
    },
  ],
  terms: [
    {
      id: 'dc8',
      en: 'McDonnell Douglas DC-8-61',
      tr: 'Dört motorlu uzun gövdeli jet',
      def: 'DC-8\'in uzatılmış "Super 60" serisinden; kanat altında dört motor, üç kişilik kokpit (kaptan, yardımcı pilot, uçuş mühendisi).',
      why: 'Yakıt sistemini uçuş mühendisi yönetiyordu. Yakıt bilgisi teknik olarak kokpitteydi, ama karar vericiye net ulaşmadı.',
    },
    {
      id: 'fuel-reserve',
      en: 'Fuel Reserve',
      tr: 'Yedek yakıt',
      def: 'Planlanan uçuşun ötesinde; yedek meydana gitme, bekleme ve beklenmeyen durumlar için taşınan yakıt.',
      why: 'United 173 kurallara uygun yakıtla kalktı. Sorun yakıt planı değil, beklemede yakıtın zamanla nasıl azaldığının izlenmemesiydi.',
    },
    {
      id: 'gear-indication',
      en: 'Landing Gear Indication',
      tr: 'İniş takımı göstergesi',
      def: 'Her takım için "aşağıda ve kilitli" (yeşil), "hareket halinde" (kırmızı) ve "yukarıda" durumlarını gösteren ışıklar.',
      why: 'Sağ ana takımın yeşili yanmadı. Takım muhtemelen kilitliydi; sorun göstergeyi besleyen mekanizmadaydı.',
    },
    {
      id: 'holding',
      en: 'Holding Pattern',
      tr: 'Bekleme paterni',
      def: 'Uçağın belirli bir nokta çevresinde, belirli irtifada yarış pisti biçiminde tur atarak beklemesi.',
      why: 'Bekleme, sorunu çözmek için zaman kazandırır. Ama her tur yakıttır; takım aşağıdayken tüketim daha da yüksektir.',
    },
    {
      id: 'fixation',
      en: 'Fixation / Channelized Attention',
      tr: 'Dikkat sabitlenmesi',
      def: 'Dikkatin tek bir soruna kilitlenip diğer kritik bilgilerin fark edilmemesi.',
      why: 'Kaptanın dikkati takım ve tahliye hazırlığındaydı. Yakıt, arka planda sessizce tükendi.',
    },
    {
      id: 'time-awareness',
      en: 'Temporal Awareness',
      tr: 'Zaman farkındalığı',
      def: 'Durumsal farkındalığın zaman boyutu: "Bu kaynakla daha ne kadar devam edebilirim?" sorusunun cevabını bilmek.',
      why: 'Yakıt pound olarak konuşuldu, dakika olarak değil. "15 dakikamız kaldı" cümlesi kararı değiştirebilirdi.',
      example: '"We have fuel for twenty minutes. We need to commence the approach now."',
    },
    {
      id: 'leadership',
      en: 'Leadership / Participative Management',
      tr: 'Liderlik / katılımcı yönetim',
      def: 'Kaptanın kararı verirken ekibin bilgisini aktif olarak istemesi ve dinlemesi.',
      why: 'Kaptan ekibine "Yakıt açısından ne kadar zamanımız var, ne düşünüyorsunuz?" diye sormadı.',
    },
    {
      id: 'assertiveness',
      en: 'Assertiveness',
      tr: 'Kendini net ifade etme / iddialı iletişim',
      def: 'Bir endişeyi saygılı ama açık, somut ve çözüm odaklı biçimde dile getirmek; gerekirse ısrar etmek.',
      why: 'Mühendis ve yardımcı pilot yakıttan bahsetti ama ima ederek. "Şimdi inmeliyiz" diyen olmadı.',
      example: '"Captain, we have fifteen minutes of fuel. We must land now."',
    },
    {
      id: 'pace',
      en: 'PACE — Probe, Alert, Challenge, Emergency',
      abbr: 'PACE',
      tr: 'Kademeli iddialı iletişim',
      def: 'Endişeyi adım adım yükseltme modeli: soru sor, uyar, itiraz et, acil durum ilan et.',
      why: 'United 173\'te ekip "Probe" aşamasında kaldı. Kademeler hiç yükseltilmedi.',
      example: 'P: "Yakıt kaç dakika yeter?" → A: "15 dakikanın altındayız." → C: "Şimdi inmeliyiz." → E: "MAYDAY FUEL."',
    },
    {
      id: 'authority-gradient',
      en: 'Steep Authority Gradient',
      tr: 'Dik otorite gradyanı',
      def: 'Kaptan ile diğer ekip üyeleri arasındaki statü ve güç farkının, bilgi paylaşımını engelleyecek kadar büyük olması.',
      why: 'Deneyimli ve otoriter bir kaptan karşısında ekip, uyarılarını yumuşattı.',
    },
    {
      id: 'fuel-exhaustion',
      en: 'Fuel Exhaustion vs. Fuel Starvation',
      tr: 'Yakıt tükenmesi / yakıt beslenememesi',
      def: 'Exhaustion: uçakta kullanılabilir yakıt kalmaması. Starvation: yakıt olduğu halde motorlara ulaşamaması.',
      why: 'United 173 bir yakıt tükenmesi (exhaustion) kazasıdır. Yangın çıkmamasının nedeni de budur.',
    },
    {
      id: 'mayday-fuel',
      en: 'Minimum Fuel / MAYDAY FUEL',
      tr: 'Asgari yakıt / yakıt acil durumu',
      def: 'Bugünkü ICAO frazeolojisinde "MINIMUM FUEL" gecikmeye toleransın kalmadığını, "MAYDAY MAYDAY MAYDAY FUEL" ise yedek yakıtın altına düşüleceğini bildirir.',
      why: 'United 173\'te acil durum, yalnızca motorlar durduktan sonra ilan edildi.',
    },
    {
      id: 'sa',
      en: 'Situational Awareness',
      abbr: 'SA',
      tr: 'Durumsal farkındalık',
      def: 'Çevrede ve uçakta olanı algılama, anlamlandırma ve yakın geleceği öngörme.',
      why: 'Kaptanın "Neden?" sorusu, yakıt durumunu zihninde canlandıramadığını gösterir.',
    },
    {
      id: 'crm',
      en: 'Crew Resource Management',
      abbr: 'CRM',
      tr: 'Ekip kaynak yönetimi',
      def: 'Güvenli ve etkili bir uçuş için tüm kaynakların (insanlar, bilgi, ekipman) etkin kullanımı. Başlangıçta "Cockpit Resource Management".',
      why: 'United 173, NTSB\'nin A-79-47 tavsiyesine ve United\'ın 1981 CRM programına doğrudan yol açtı.',
    },
    {
      id: 'swiss',
      en: 'Swiss Cheese Model',
      tr: 'İsviçre peyniri modeli',
      def: 'James Reason\'ın modeli: her savunma katmanının delikleri vardır; kaza, delikler aynı anda hizalandığında olur.',
      why: 'Korozyon, gösterge arızası, uzun bekleme, liderlik tarzı ve yumuşak uyarılar tek başına ölümcül değildi.',
    },
  ],
  cheese: [
    {
      layer: 'Teknik / bakım',
      holes: [
        { text: 'Sağ ana takım hareket silindirinde korozyon; takım kontrolsüz düştü', t: U('17:09:00') },
        { text: 'Gösterge sistemi hasar gördü; takım kilitli olsa da yeşil ışık yanmadı' },
      ],
    },
    {
      layer: 'Prosedür',
      holes: [
        { text: 'Yakıt durumunu dakika cinsinden bildirme alışkanlığı yoktu' },
        { text: 'Takım aşağıdayken uzun bekleme yakıt tüketimini artırdı', t: U('17:12:00') },
        { text: 'Acil durum ancak motorlar durduktan sonra ilan edildi', t: U('18:13:50') },
      ],
    },
    {
      layer: 'Ekip ve liderlik',
      holes: [
        { text: 'Kaptan takım ve tahliye hazırlığına odaklandı; yakıt bilgisini istemedi' },
        { text: 'Ekip yakıttan ima ederek bahsetti; net talep ("şimdi inmeliyiz") olmadı', t: U('17:50:00') },
        { text: 'Dik otorite gradyanı: kaptanın kararı sorgulanmadı' },
      ],
    },
    {
      layer: 'Organizasyon',
      holes: [
        { text: 'Dönemin eğitimi teknik beceriye odaklıydı; ekip iletişimi ve iddialı iletişim öğretilmiyordu' },
      ],
    },
  ],
  crm: [
    {
      title: 'İddialı iletişim',
      en: 'Assertiveness',
      moment: 'Mühendis "15 dakika yakıtı çok azaltacak" dedi; ama "şimdi inmeliyiz" demedi.',
      t: U('17:50:00'),
      better: '"Kaptan, 15 dakikalık yakıtımız var. Kabin hazır olmasa da şimdi yaklaşmaya başlamalıyız."',
      today: 'PACE ve benzeri modeller, endişeyi kademeli ve net biçimde yükseltmeyi öğretir.',
    },
    {
      title: 'Katılımcı liderlik',
      en: 'Participative Leadership',
      moment: 'Kaptan kabin hazırlığı için süre verirken ekibe yakıtı sormadı.',
      t: U('17:38:00'),
      better: '"Hazırlık için 15 dakika gerekiyor. Yakıt buna yeter mi? Fikriniz nedir?"',
      today: 'Kaptan kararı verir, ama önce ekibin bilgisini ister. "Kararı ben veririm, bilgiyi hepimiz getiririz."',
    },
    {
      title: 'Zaman ve yakıt farkındalığı',
      en: 'Fuel / Time Awareness',
      moment: 'Yakıt pound olarak konuşuldu; kalan süre hiç net hesaplanmadı.',
      t: U('18:01:00'),
      better: 'Yakıtı dakikaya çevirip bir "son karar zamanı" (bingo) belirlemek.',
      today: 'Bekleme sırasında "bingo fuel" ve "minimum fuel" sınırları belirlenir, ATC\'ye zamanında bildirilir.',
    },
    {
      title: 'Görev dağılımı',
      en: 'Workload Management',
      moment: 'Takım sorunu ve kabin hazırlığı tüm dikkati aldı.',
      t: U('17:12:00'),
      better: 'Bir pilot uçağı uçurur ve yakıtı izler; diğeri arızayı ve kabin koordinasyonunu yönetir.',
      today: 'Arıza yönetiminde PF/PM ayrımı ve düzenli "durum özeti" (yakıt, zaman, plan).',
    },
  ],
  changes: [
    {
      title: 'NTSB A-79-47: CRM tavsiyesi',
      text: 'NTSB, FAA\'dan tüm havayollarının ekiplerine "flightdeck resource management" ilkelerini öğretmesini istedi: kaptanlar için katılımcı yönetim, diğer ekip üyeleri için iddialı iletişim eğitimi.',
    },
    {
      title: 'United Airlines CRM programı (1981)',
      text: 'United Airlines, ABD\'deki ilk kapsamlı CRM eğitim programını 1981\'de başlattı. Program daha sonra sektörün geneline yayıldı.',
    },
    {
      title: 'CRM\'in standart hale gelmesi',
      text: 'FAA ve diğer otoriteler CRM eğitimini tavsiye eden ve sonra zorunlu kılan düzenlemeler yayımladı. Bugün CRM, pilotların yanında kabin ekibi, bakım ve ATC\'yi de kapsayan bir eğitimdir.',
    },
    {
      title: 'Yakıt bildirimleri',
      text: 'Bugün ICAO frazeolojisinde "MINIMUM FUEL" ve "MAYDAY MAYDAY MAYDAY FUEL" ifadeleri tanımlıdır. Ekiplerin yakıtı zaman olarak düşünmesi ve sınırları önceden belirlemesi eğitimlerin parçasıdır.',
    },
  ],
  interview: [
    {
      q: 'United 173 kazasından ne öğrendin?',
      a: [
        'Bu kaza bana bilginin kokpitte olmasının yetmediğini öğretti. Uçuş mühendisi yakıtın azaldığını biliyordu, yardımcı pilot da biliyordu; ama bu bilgi kaptanın kararına dönüşmedi.',
        'Ekip yakıttan ima ederek bahsetti. "Şimdi inmeliyiz" diyen olmadı. Kaptan da kabin hazırlığına odaklandığı için ekibine "yakıt ne durumda" diye sormadı. Sonuçta muhtemelen tamamen sağlam bir uçak, yakıtsızlıktan düştü.',
        'Ben buradan iki ders çıkarıyorum. Ekip üyesi olarak endişemi PACE ile net ve somut söylemeliyim; yakıtı mutlaka dakika olarak ifade etmeliyim. Kaptan olarak ise ekibimin bilgisini aktif olarak istemeli ve kararımı buna göre vermeliyim.',
        'Bu kaza, NTSB\'nin CRM tavsiyesine ve United\'ın 1981\'deki ilk CRM programına yol açtı. Yani bugün aldığımız CRM eğitiminin doğrudan kaynaklarından biri.',
      ],
      phrases: ['assertiveness', 'PACE', 'participative leadership', 'fuel in minutes', 'A-79-47'],
    },
    {
      q: 'Kaptan senin uyarını duymuyorsa ne yaparsın?',
      a: [
        'Önce soruyla başlarım: "Kaptan, yakıtımız kaç dakika yeter?" Cevap yetersizse somut bir uyarıya geçerim: "Kaptan, 15 dakikanın altındayız."',
        'Hâlâ bir değişiklik yoksa açıkça itiraz ederim: "Şimdi inmemiz gerekiyor." Uçak gerçekten tehlikedeyse acil durumu ilan etmekten çekinmem.',
        'Bunu yaparken saygılı kalırım ama mesajı yumuşatmam. Ortak hedefimiz uçağı güvenle indirmek.',
      ],
      phrases: ['probe', 'alert', 'challenge', 'emergency'],
    },
    {
      q: 'Kaptan olduğunda ekibinin seni uyarabilmesini nasıl sağlarsın?',
      a: [
        'Brifingde açıkça söylerim: "Bir şey fark ederseniz hemen söyleyin; ben de yanılabilirim."',
        'Kritik kararlardan önce ekibin görüşünü sorarım. Bir uyarı geldiğinde teşekkür eder ve ciddiye alırım. Böylece otorite gradyanını yumuşatırım.',
      ],
      phrases: ['open briefing', 'authority gradient', 'speak up culture'],
    },
  ],
  quiz: [
    {
      q: 'United 173 neden düştü?',
      options: ['Takım çöktü', 'Yakıt tükendi', 'Motor yangını', 'Buzlanma'],
      answer: 1,
      why: 'Uçak yaklaşık bir saat beklemede kaldıktan sonra tüm motorlarda yakıt tükendi.',
    },
    {
      q: 'Sağ ana takımın gerçek durumu neydi?',
      options: ['Yukarıda kaldı', 'Muhtemelen aşağıda ve kilitliydi; gösterge hasarlıydı', 'Koptu', 'Lastiği patladı'],
      answer: 1,
      why: 'Takım silindirindeki korozyon takımın serbest düşmesine ve göstergenin hasarlanmasına yol açtı; takım muhtemelen kilitliydi.',
    },
    {
      q: '"Why?" sorusuna yardımcı pilotun cevabı neydi?',
      options: ['"Gear."', '"Fuel."', '"Weather."', '"ATC."'],
      answer: 1,
      why: 'Tek kelimelik cevap — "Fuel." — kaptanın yakıt durumunu hâlâ kavramadığını gösterir.',
    },
    {
      q: 'Hangi NTSB tavsiyesi CRM eğitimini başlattı?',
      options: ['A-77-01', 'A-79-47', 'A-82-08', 'A-90-12'],
      answer: 1,
      why: 'A-79-47: kaptanlar için katılımcı yönetim, diğer ekip üyeleri için iddialı iletişim eğitimi.',
    },
    {
      q: 'Kazada neden yangın çıkmadı?',
      options: ['Yağmur yağıyordu', 'Tanklarda yakıt kalmamıştı', 'Uçak suya düştü', 'İtfaiye hazırdı'],
      answer: 1,
      why: 'Yakıt tükenmesi, darbe sonrası yangını da önledi; bu da hayatta kalma oranını artırdı.',
    },
    {
      q: 'PACE modelinde "C" neyi ifade eder?',
      options: ['Confirm', 'Challenge', 'Callout', 'Check'],
      answer: 1,
      why: 'Probe – Alert – Challenge – Emergency. Challenge: kararı açıkça sorgulamak ve alternatif önermek.',
    },
  ],
  sources: [
    {
      title: 'Aircraft Accident Report: United Airlines, Inc., McDonnell-Douglas DC-8-61, N8082U, Portland, Oregon, December 28, 1978 (NTSB-AAR-79-7)',
      publisher: 'National Transportation Safety Board (ABD)',
      year: '1979',
      note: 'Resmî kaza raporu: olası neden, CVR alıntıları ve A-79-47 tavsiyesi. CVR saatleri bu rapora göre kontrol edildi (Aralık 2026).',
      url: 'https://www.faa.gov/sites/faa.gov/files/2022-11/AAR79-07.pdf',
    },
    {
      title: 'Resource Management on the Flightdeck (NASA CP-2120)',
      publisher: 'NASA Ames Research Center',
      year: '1980',
      note: '1979 çalıştayı; CRM kavramının doğuşu.',
    },
    {
      title: 'Crew Resource Management (Advisory Circular 120-51)',
      publisher: 'FAA',
      year: '1989 →',
      note: 'CRM eğitimi için FAA rehberi (sonraki revizyonlarıyla).',
    },
  ],
  photos: [],
}
