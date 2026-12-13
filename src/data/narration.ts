/** Anlatıcı metinleri: her bölümün başında, sahne akarken anlatıcının söylediği kısa hikâye.
 *  Ekrandaki metni okumaz; olayı birinin anlattığı gibi kurar. Ses dosyası varsa (public/audio/manifest.json)
 *  o çalınır, yoksa tarayıcının en doğal Türkçe sesi kullanılır. Anahtar: kaza id → bölüm id. */
export const NARRATION: Record<string, Record<string, string>> = {
  tenerife: {
    bomb: '1977 baharı, bir pazar öğleden sonrası. Las Palmas havalimanında bir bomba patlıyor ve adaya gelen bütün uçaklar, komşu Tenerife\'deki küçük bir havalimanına yönlendiriliyor.',
    congestion: 'Los Rodeos bu kadar kalabalığa hazır değil. Apron doluyor, taksi yolu otoparka dönüyor. İki dev 747, KLM ve Pan Am, burada sıkışıp kalıyor.',
    pressure: 'KLM kaptanı saate bakıyor. Görev süresi dolmak üzere, gecikirse ekip Amsterdam\'a dönemeyebilir. Zaman kazanmak için burada yakıt alıyor; Pan Am ise arkasında beklemek zorunda.',
    fog: "Saatler geçiyor. Las Palmas yeniden açılınca kalkışlar başlayacak, ama tam o sırada bulut platoya iniyor. Kuleden bakınca pist sisin içinde kayboluyor. Yer radarı yok; kule uçakları artık yalnızca telsizden takip edebiliyor.",
    backtrack: "Önce KLM yola çıkıyor. Apron tıkalı olduğu için taksi yolu kullanılamıyor; kule KLM'yi pistin üzerinden, sisin içinden pistin sonuna kadar ilerletiyor. Orada geri dönüp kalkışa hazırlanacak. Pan Am arkada sırasını bekliyor.",
    third: "Birkaç dakika sonra Pan Am de piste giriyor ve aynı yoldan KLM'nin arkasından ilerliyor. Kule ona pisti soldaki üçüncü çıkıştan terk etmesini söylüyor. Ama yayın net değil ve kokpit emin olamıyor: birinci mi dedi, üçüncü mü?",
    ready: "KLM pistin sonuna varıyor ve yavaşça yüz seksen derece dönüyor. Pan Am hâlâ pistin üzerinde, sisin içinde üçüncü çıkışı arıyor.",
    why: 'Beş yüz seksen üç kişi hayatını kaybediyor. Havacılık tarihinin en ağır kazası. Ve bu kaza, kokpitte kimsenin itiraz edemediği bir sistemin bedelini ödetiyor.',
  },
  'eastern-401': {
    flight: '1972 yılının son günlerinden biri. Eastern 401, New York\'tan Miami\'ye uçuyor. Uçak yepyeni bir TriStar; kokpitte deneyimli bir ekip var.',
    light: 'Miami\'ye yaklaşırken iniş takımı indiriliyor. Ana takımların ışıkları yanıyor, burun takımınınki yanmıyor. Ekip doğru olanı yapıyor ve pas geçiyor.',
    goaround: 'Uçak iki bin feet\'e tırmanıyor ve batıya, Everglades bataklığının üzerine yönlendiriliyor. Aşağıda tek bir ışık yok. Gece burada ufuk kayboluyor.',
    autopilot: 'Otopilot devrede. Ve sonra herkes, on iki dolarlık bir ampule eğiliyor. Lamba yuvasında sıkışıyor, iki pilot da onunla uğraşıyor, mühendis aşağıya iniyor.',
    disconnect: 'Bir an kaptan arkaya dönerken kumandaya hafifçe yaslanıyor. İrtifa tutma sessizce devreden çıkıyor. Uçak çok yavaş, neredeyse hissedilmeden alçalmaya başlıyor.',
    chime: 'Bir uyarı sesi çalıyor. Yarım saniyelik, yumuşak bir çan. Ama ses mühendisin yerinden geliyor ve mühendis orada değil. Kimse duymuyor.',
    atc: 'Yerde, radar ekranında kontrolör bir şey görüyor: dokuz yüz feet. Emin değil. "İrtifanızı kontrol edin" demek yerine, işlerin nasıl gittiğini soruyor.',
    altitude: 'Dönüşe başlarken yardımcı pilot altimetreye bakıyor. Ve ilk kez fark ediyor.',
    impact: 'Uçak, sola yatmış halde bataklığa çarpıyor ve dağılıyor. Yumuşak zemin, darbenin bir kısmını emiyor.',
    rescue: 'Karanlıkta hava botuyla avlanan bir adam düşüşü görüyor ve enkaza ilk ulaşan oluyor. Yüz yetmiş altı kişiden yetmiş beşi kurtuluyor.',
    why: 'Uçak çalışıyordu. Sorun bir ampuldü. Ama üç deneyimli kişinin hiçbiri, dört dakika boyunca uçağı uçurmuyordu.',
  },
  'united-173': {
    flight: '1978\'in Noel haftası. United 173, Denver\'dan Portland\'a iniyor. Kokpitte deneyimli bir kaptan, yardımcı pilot ve uçuş mühendisi var.',
    gear: 'Takım indiriliyor ve uçak sarsılıyor. Sert bir gümbürtü. Sağ ana takımın ışığı yanmıyor. Ekip yaklaşmayı bırakıp beklemeye çıkıyor.',
    hold: 'Ve bekleme başlıyor. Portland\'ın üzerinde, karanlıkta, dar daireler. Ekip takımla uğraşıyor. Dakikalar geçiyor, yakıt sessizce azalıyor.',
    prep: 'Kaptan kabine hazırlık için biraz daha zaman veriyor. Her şey kusursuz olsun istiyor. Ama kimse, o zamanın yakıtla nasıl ödeneceğini hesaplamıyor.',
    fuel: 'Mühendis yakıttan söz ediyor. Yardımcı pilot da. Ama sözler ima olarak kalıyor. Kimse "Şimdi inmeliyiz" demiyor.',
    engine: 'Ve sonra ilk motor susuyor. Kaptan nedenini soruyor. Cevap tek kelime.',
    mayday: 'Motorlar birer birer duruyor. Ekip artık hiçbir piste yetişemeyeceğini biliyor. Yardımcı pilot mayday ilan ediyor.',
    impact: 'Kaptan karanlıkta açık bir alan arıyor ve uçağı ağaçların arasına süzülerek indiriyor. Tanklar boş olduğu için yangın çıkmıyor.',
    rescue: 'On kişi hayatını kaybediyor. Sonradan anlaşılıyor ki takım büyük olasılıkla zaten aşağıda ve kilitliydi.',
    why: 'Bu kaza, havacılığın kendine sorduğu en önemli soruyu doğurdu: kokpitteki herkesin bildiği bir şeyi, kaptan nasıl duymaz? Cevabın adı CRM oldu.',
  },
  'air-florida-90': {
    snow: '1982, ocak ayının ortası. Washington\'a kar yağıyor. Air Florida 90, güneye, güneşe uçmak için bekliyor.',
    deice: 'Uçak kapıda buzdan arındırılıyor. Ama kar durmuyor. Çekici buzlu zeminde kayıyor ve kaptan uçağı ters itkiyle geri çıkarmaya çalışıyor.',
    queue: 'Kalkış kuyruğu uzun. Kar kanatlara yeniden yağıyor. Yardımcı pilot öndeki uçağa bakıyor ve buzun nasıl tutunduğunu görüyor.',
    exhaust: 'Kaptan öndeki uçağın egzozuna iyice yaklaşıyor; sıcak hava karı eritsin diye. Yardımcı pilot kanatlara bir kez daha bakmayı öneriyor. Öneri geçiştiriliyor.',
    cleared: 'Sıra geliyor. Kule kalkış iznini veriyor ve acele etmelerini istiyor. Kokpitten bakınca her şey normal görünüyor.',
    roll: 'Gaz kolları ileri. Göstergeler kalkış gücünü gösteriyor ama uçak tembel. Yardımcı pilot bir şeylerin doğru olmadığını söylüyor. Bir kez değil, birkaç kez.',
    shaker: 'Uçak yerden kesiliyor ve kumanda titremeye başlıyor. Uçak tırmanamıyor. Kaptan burnu indirmeye çalışıyor; ama gaz sonuna kadar itilmiyor.',
    bridge: 'Önlerinde, araçlarla dolu bir köprü.',
    rescue: 'Uçak buzlu nehre gömülüyor. Kuyrukta altı kişi tutunuyor. Helikopter geldiğinde, yolculardan biri halatı defalarca başkalarına uzatıyor.',
    why: 'Yardımcı pilot haklıydı ve bunu söyledi. Ama yeterince açık söylemedi ve kimse dinlemedi. CRM\'in öğrettiği şey tam olarak budur.',
  },
}

/** Ara anlatımlar: sahne akarken, konuşma olmayan uzun aralıklarda ne olduğunu anlatır.
 *  at: sim saniyesi; bu an geçilince çalar. Anahtar: kaza id → liste. */
export const NARRATION_BEATS: Record<string, { id: string; at: number; text: string }[]> = {
  tenerife: [
    {
      id: 'fogwait',
      at: 388,
      text: 'Sis o kadar yoğun ki iki uçak birbirini göremiyor, kule de ikisini göremiyor. KLM pistin sonuna doğru ilerlemeyi sürdürüyor; kule nerede olduğunu ancak telsizden sorarak öğrenebiliyor.',
    },
    {
      id: 'c3miss',
      at: 563,
      text: 'Pan Am üçüncü çıkışa geliyor. Ama bir yedi yüz kırk yedi için bu dönüş çok keskin ve ekip pistte ilerlemeye devam ediyor. Pistin öbür ucunda KLM kalkış yönüne dönmüş; kaptan gaz kollarını itmeye başlıyor.',
    },
    {
      id: 'aftermath',
      at: 651,
      text: 'Son kırk saniyede neler oldu? Müsaade okunurken KLM kaptanı frenleri bıraktı. Kule "bekleyin" dedi, Pan Am "hâlâ pistteyiz" dedi; iki yayın üst üste bindi ve KLM kokpitinde yalnızca bir ıslık duyuldu. Mühendis sordu, kaptan "evet" dedi ve kimse ikinci kez sormadı.',
    },
  ],
}
