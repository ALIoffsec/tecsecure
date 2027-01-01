export type SeoGuide = {
  /** What the price is made of; shown with the service's own starting price when staff have set one. */
  price: string[];
  /** Practical advice a customer can use before ordering. Engineering facts only, no claims about the company. */
  guide: { title: string; text: string }[];
  /** Pages of the site that continue the topic. */
  links: { href: string; title: string }[];
};

/**
 * The longer part of the service landing pages (lib/seo-pages.ts), keyed by page slug. Numbers are standard
 * arithmetic (a stream of 2 Mbit/s is about 21 GB a day; copper Ethernet runs up to 100 m), not promises.
 */
export const seoGuides: Record<string, SeoGuide> = {
  "toshkentda-videokuzatuv-ornatish": {
    price: ["Kameralar soni va aniqligi (2, 4 yoki 8 megapiksel)", "Yozuv necha kun saqlanishi, ya’ni disk hajmi", "Kabel uzunligi va u qayerdan o‘tishi: ochiq, kanalda yoki devor ichida", "Balandlik va montaj sharoiti: fasad, ombor, ko‘cha ustuni"],
    guide: [
      { title: "Nechta kamera kerak?", text: "Kameralarni maydonga qarab emas, savolga qarab joylashtiring: kirishda yuz aniq ko‘rinsin, kassada pul va qo‘llar ko‘rinsin, omborda esa umumiy harakat ko‘rinsin. Kichik do‘konga odatda kirish, kassa va zal uchun 3–4 ta kamera yetadi, aniq soni xonaning shakliga bog‘liq." },
      { title: "Disk hajmini qanday hisoblash mumkin?", text: "2 megapikselli kamera H.265 siqishda taxminan 2 Mbit/s oqim beradi, bu bir kunda 21 GB atrofida. Demak 4 ta kamera 30 kun uzluksiz yozsa, 2,6 TB ga yaqin joy kerak. Faqat harakat bo‘lganda yozish bu hajmni ancha kamaytiradi." },
      { title: "IP kamera yoki analog?", text: "Yangi tizim uchun odatda IP kamera qulay: bitta kabel ham tasvir, ham quvvat (PoE) uzatadi. Eski analog kabel yaxshi holatda bo‘lsa, uni saqlab qolib, faqat kamera va registratorni almashtirish arzonroq chiqishi mumkin." },
      { title: "Montajdan oldin nimani tayyorlash kerak?", text: "Xona rejasi yoki oddiy chizma, internet bor-yo‘qligi, registrator turadigan quruq va qulflanadigan joy. Kamera xodimlarni ham olsa, ularni oldindan ogohlantiring va kuzatuv belgisini osing." }
    ],
    links: [{ href: "/products?category=kameralar", title: "Kameralar va narxlari" }, { href: "/products?category=videoregistratorlar", title: "Videoregistratorlar" }, { href: "/estimate?tab=cctv", title: "Videokuzatuv smetasini hisoblash" }]
  },
  "ofis-tarmogi-va-wifi-ornatish": {
    price: ["Ish joylari va tarmoq nuqtalari soni", "Kabel uzunligi va yotqizish usuli", "Kirish nuqtalari (Wi-Fi) soni va xona devorlari", "Mavjud uskunalardan qaysilari qolishi mumkinligi"],
    guide: [
      { title: "Wi-Fi nega sekin ishlaydi?", text: "Ko‘pincha sabab internet tarifida emas: router burchakda turadi, signal beton devordan o‘tadi yoki qo‘shni tarmoqlar bilan bir kanalda ishlaydi. Avval kabel orqali tezlikni o‘lchang. Kabelda tez, Wi-Fi da sekin bo‘lsa, muammo simsiz qismda." },
      { title: "Nechta kirish nuqtasi kerak?", text: "Bitta kuchli router o‘rniga bir nechta kirish nuqtasini kabel bilan ulash barqarorroq. Har 100 kvadrat metrga yoki qalin devor bilan ajralgan har bir zonaga bittadan hisoblab boshlash mumkin, aniq joyi o‘lchovdan keyin belgilanadi." },
      { title: "Kabel uzunligi chegarasi", text: "Mis tarmoq kabeli (UTP) bitta uzluksiz qismda 100 metrgacha ishlaydi. Undan uzoqqa oraliq kommutator yoki optik kabel kerak bo‘ladi. Kamera va kirish nuqtalariga PoE kommutator bo‘lsa, alohida rozetka kerak emas." },
      { title: "Mehmonlar uchun alohida tarmoq", text: "Mijozlar va mehmonlar kompaniya kompyuterlari, kassa va kameralar turgan tarmoqqa ulanmasligi kerak. Alohida mehmon tarmog‘i bu xavfni yopadi va tezlikni cheklash imkonini beradi." }
    ],
    links: [{ href: "/products?category=tarmoq-uskunalari", title: "Tarmoq uskunalari va narxlari" }, { href: "/products?category=kommutatorlar", title: "Kommutatorlar" }, { href: "/estimate", title: "Tarmoq smetasini hisoblash" }]
  },
  "kiberxavfsizlik-auditi": {
    price: ["Tekshiriladigan tizimlar soni: tarmoq, server, sayt, ilova", "Tekshiruv turi: tashqaridan, ichkaridan yoki ikkalasi", "Hisobot kimga kerakligi: texnik xodimga, rahbariyatga yoki ikkalasiga", "Tuzatishdan keyingi qayta tekshiruv kerakligi"],
    guide: [
      { title: "Audit qachon kerak bo‘ladi?", text: "Yangi sayt yoki server ishga tushganda, xodim ketganda va uning kirish huquqlari noaniq qolganda, shubhali kirish yoki pul yo‘qolishi kuzatilganda, shuningdek hamkor yoki buyurtmachi xavfsizlik hujjatini so‘raganda." },
      { title: "Auditdan oldin o‘zingiz nima qila olasiz?", text: "Muhim hisoblarda ikki bosqichli kirishni yoqing, ishdan ketgan xodimlar hisobini yoping, zaxira nusxadan bitta faylni tiklab ko‘ring va tizimlarni yangilang. Bu to‘rt ish eng ko‘p uchraydigan xavflarni kamaytiradi." },
      { title: "Hisobotda nima bo‘lishi kerak?", text: "Har bir topilma uchun: nima topildi, qanday dalil bor, biznesga qanday zarar yetkazishi mumkin va qanday tuzatiladi. Faqat dastur chiqargan uzun ro‘yxat audit emas, chunki unda qaysi biri muhimligi ko‘rinmaydi." },
      { title: "Yozma ruxsat nega shart?", text: "Tizimni egasining ruxsatisiz tekshirish qonunga zid. Shuning uchun ishdan oldin qaysi manzillar, qaysi vaqtda va qanday usullar bilan tekshirilishi yozma kelishiladi." }
    ],
    links: [{ href: "/security-check", title: "10 savollik xavfsizlik testi" }, { href: "/sample-report", title: "Hisobot namunasi" }, { href: "/cybersecurity", title: "Kiberxavfsizlik yo‘nalishi" }]
  },
  "kompaniyalar-uchun-it-yordam": {
    price: ["Kompyuter, server va tarmoq qurilmalari soni", "Yordam vaqti: ish kunlari yoki kengaytirilgan vaqt", "Joyiga chiqishlar soni", "Monitoring va zaxira nusxa nazorati kerakligi"],
    guide: [
      { title: "Shtatdagi xodimmi yoki oylik xizmatmi?", text: "Har kuni o‘nlab murojaat bo‘lsa, shtatdagi xodim qulay. Murojaatlar haftada bir necha marta bo‘lsa, oylik xizmat odatda arzonroq va xodim ta’tilga chiqqanda ish to‘xtab qolmaydi." },
      { title: "Shartnomada nimalar yozilishi kerak?", text: "Qaysi qurilmalar kirishi, murojaat qayerga yuborilishi, javob vaqti, joyiga chiqish shartlari va shartnoma tugaganda parollar qanday topshirilishi. Parollar doim kompaniyada ham saqlansin." },
      { title: "Zaxira nusxani kim tekshiradi?", text: "Zaxira nusxa olinayotgani yetarli emas, undan tiklab ko‘rish kerak. Muhim ma’lumotning kamida bitta nusxasi boshqa joyda va doimiy ulanmagan holda tursin: shunda shifrlovchi virus ham unga yetmaydi." },
      { title: "Boshlashdan oldin nimani tayyorlash kerak?", text: "Kompyuterlar va serverlar soni, internet provayderi, ishlatiladigan dasturlar (buxgalteriya, kassa, CRM) va oxirgi oyda eng ko‘p uchragan uchta muammo. Shu ma’lumot bilan taklif aniqroq chiqadi." }
    ],
    links: [{ href: "/support-plans", title: "Oylik paketlar" }, { href: "/consultation", title: "Konsultatsiya" }, { href: "/security-check", title: "Xavfsizlik testi" }]
  },
  "kirish-nazorati-va-face-id-ornatish": {
    price: ["Eshiklar va turniketlar soni", "Tanish usuli: karta, barmoq izi, yuz yoki kod", "Qulf turi va eshikning holati", "Ish vaqti hisobi yoki boshqa dastur bilan bog‘lash kerakligi"],
    guide: [
      { title: "Karta, barmoq izi yoki yuz?", text: "Karta arzon va tez, lekin uni boshqaga berib yuborish mumkin. Barmoq izi qo‘l iflos yoki nam bo‘ladigan joyda qiynaladi. Yuzni tanish qo‘lsiz ishlaydi va kelish-ketish hisobiga qulay, lekin yorug‘lik va o‘rnatish balandligi muhim." },
      { title: "Qaysi qulf mos keladi?", text: "Elektromagnit qulf tok bor paytda ushlab turadi, tok o‘chsa ochiladi, shuning uchun zaxira quvvat bloki kerak. Elektromexanik qulf tok bo‘lmaganda ham yopiq qolishi mumkin. Odamlar chiqadigan eshik favqulodda holatda ichkaridan doim ochilishi shart." },
      { title: "Ish vaqti hisobi", text: "Terminal kelish va ketish vaqtini yozib boradi, hisobotni kompyuterdan olish mumkin. Oldindan smenalar, tushlik va kechikish qoidasini belgilab qo‘ying, aks holda hisobot bahsga sabab bo‘ladi." },
      { title: "Yuz va barmoq izi — shaxsiy ma’lumot", text: "Xodimlarning roziligini oling, ma’lumot qayerda saqlanishini va uni kim ko‘ra olishini belgilang, ishdan ketgan xodimni tizimdan o‘chiring." }
    ],
    links: [{ href: "/products?category=face-id-va-biometrika", title: "Face ID va biometrik terminallar" }, { href: "/products?category=kirish-nazorati", title: "Kirish nazorati uskunalari" }, { href: "/xizmat/domofon-ornatish", title: "Domofon o‘rnatish" }]
  },
  "domofon-ornatish": {
    price: ["Chaqiruv panellari va ichki monitorlar soni", "Kabel bor-yo‘qligi va masofa", "Qulf, eshik yopqich va quvvat bloki kerakligi", "Telefonga qo‘ng‘iroq funksiyasi kerakligi"],
    guide: [
      { title: "IP domofonmi yoki oddiy?", text: "Oddiy videodomofon bitta uy uchun sodda va arzon. IP domofon tarmoqqa ulanadi, qo‘ng‘iroqni telefonga yuborishi va videokuzatuv bilan birga ishlashi mumkin. Ko‘p xonadonli uy va ofis uchun IP qulayroq." },
      { title: "Qulf va yopqich", text: "Domofonning o‘zi eshikni yopmaydi: elektr qulf va eshik yopqichi alohida tanlanadi. Yopqich eshik vazniga mos bo‘lmasa, eshik qattiq uriladi yoki oxirigacha yopilmaydi. Shuning uchun eshik eni va vaznini oldindan ayting." },
      { title: "Chaqiruv panelini qayerga qo‘yish kerak?", text: "Panel yuz balandligiga yaqin, yomg‘ir va to‘g‘ridan-to‘g‘ri quyosh tushmaydigan joyga o‘rnatiladi. Quyosh kameraga qarab tursa, kelgan odam qorong‘i ko‘rinadi." },
      { title: "Tok o‘chganda nima bo‘ladi?", text: "Zaxira quvvat bloki bo‘lmasa, domofon ishlamaydi, elektromagnit qulf esa ochilib qoladi. Darvoza va kirish eshigi uchun akkumulyatorli blokni hisobga qo‘shib qo‘ygan ma’qul." }
    ],
    links: [{ href: "/products?category=domofonlar", title: "Domofonlar va narxlari" }, { href: "/xizmat/kirish-nazorati-va-face-id-ornatish", title: "Kirish nazorati va Face ID" }, { href: "/request-service", title: "Ariza qoldirish" }]
  },
  "ustanovka-videonablyudeniya-tashkent": {
    price: ["Количество камер и разрешение (2, 4 или 8 мегапикселей)", "Сколько дней хранить запись, то есть объём диска", "Длина кабеля и способ прокладки: открыто, в канале или в стене", "Высота и условия монтажа: фасад, склад, уличный столб"],
    guide: [
      { title: "Сколько нужно камер?", text: "Расставляйте камеры не по площади, а по задаче: на входе должно быть видно лицо, на кассе деньги и руки, на складе общее движение. Небольшому магазину обычно хватает 3–4 камер: вход, касса и зал. Точное число зависит от формы помещения." },
      { title: "Как посчитать объём диска?", text: "Камера 2 Мп при сжатии H.265 даёт поток около 2 Мбит/с, это примерно 21 ГБ в сутки. Значит, 4 камеры при непрерывной записи за 30 дней займут около 2,6 ТБ. Запись только по движению заметно уменьшает этот объём." },
      { title: "IP-камеры или аналоговые?", text: "Для новой системы обычно удобнее IP: по одному кабелю идут и изображение, и питание (PoE). Если старый аналоговый кабель в хорошем состоянии, дешевле может оказаться оставить его и заменить только камеры и регистратор." },
      { title: "Что подготовить до монтажа?", text: "План помещения или простую схему, информацию об интернете и сухое запираемое место для регистратора. Если камеры снимают сотрудников, предупредите их заранее и повесьте табличку о видеонаблюдении." }
    ],
    links: [{ href: "/products?category=kameralar", title: "Камеры и цены" }, { href: "/products?category=videoregistratorlar", title: "Видеорегистраторы" }, { href: "/estimate?tab=cctv", title: "Рассчитать смету" }]
  },
  "lokalnaya-set-i-wifi-dlya-ofisa": {
    price: ["Количество рабочих мест и сетевых точек", "Длина кабеля и способ прокладки", "Количество точек доступа Wi-Fi и материал стен", "Что из имеющегося оборудования можно оставить"],
    guide: [
      { title: "Почему Wi-Fi работает медленно?", text: "Чаще всего дело не в тарифе: роутер стоит в углу, сигнал проходит через бетон или соседние сети работают на том же канале. Сначала измерьте скорость по кабелю. Если по кабелю быстро, а по Wi-Fi медленно, проблема в беспроводной части." },
      { title: "Сколько нужно точек доступа?", text: "Несколько точек доступа, подключённых кабелем, стабильнее одного мощного роутера. Для начала можно считать по одной на каждые 100 квадратных метров или на каждую зону за толстой стеной, точные места определяют после замера." },
      { title: "Предел длины кабеля", text: "Медный сетевой кабель (UTP) работает на одном отрезке до 100 метров. Дальше нужен промежуточный коммутатор или оптика. С PoE-коммутатором камерам и точкам доступа не нужна отдельная розетка." },
      { title: "Отдельная сеть для гостей", text: "Клиенты и гости не должны попадать в сеть, где стоят компьютеры компании, касса и камеры. Отдельная гостевая сеть закрывает этот риск и позволяет ограничить скорость." }
    ],
    links: [{ href: "/products?category=tarmoq-uskunalari", title: "Сетевое оборудование и цены" }, { href: "/products?category=kommutatorlar", title: "Коммутаторы" }, { href: "/estimate", title: "Рассчитать смету сети" }]
  },
  "audit-kiberbezopasnosti": {
    price: ["Количество проверяемых систем: сеть, серверы, сайт, приложения", "Вид проверки: снаружи, изнутри или обе", "Для кого отчёт: для технического специалиста, руководства или обоих", "Нужна ли повторная проверка после исправлений"],
    guide: [
      { title: "Когда нужен аудит?", text: "При запуске нового сайта или сервера, после ухода сотрудника с неясными правами доступа, при подозрительных входах или пропаже денег, а также когда партнёр или заказчик просит документ о безопасности." },
      { title: "Что можно сделать самим до аудита?", text: "Включите двухэтапный вход в важных аккаунтах, закройте учётные записи ушедших сотрудников, попробуйте восстановить один файл из резервной копии и обновите системы. Эти четыре шага снижают самые частые риски." },
      { title: "Что должно быть в отчёте?", text: "По каждой находке: что найдено, какое есть доказательство, чем это грозит бизнесу и как исправить. Длинный список из программы-сканера это не аудит: из него не видно, что важно." },
      { title: "Зачем письменное разрешение?", text: "Проверять систему без разрешения владельца незаконно. Поэтому до начала работ письменно согласуют адреса, время и методы проверки." }
    ],
    links: [{ href: "/security-check", title: "Тест безопасности из 10 вопросов" }, { href: "/sample-report", title: "Пример отчёта" }, { href: "/cybersecurity", title: "Кибербезопасность" }]
  },
  "it-podderzhka-dlya-kompanii": {
    price: ["Количество компьютеров, серверов и сетевых устройств", "Время поддержки: рабочие дни или расширенный график", "Количество выездов", "Нужны ли мониторинг и контроль резервных копий"],
    guide: [
      { title: "Штатный специалист или ежемесячный сервис?", text: "Если обращений десятки в день, удобнее штатный сотрудник. Если несколько в неделю, ежемесячный сервис обычно дешевле, и работа не останавливается, когда сотрудник в отпуске." },
      { title: "Что должно быть в договоре?", text: "Какие устройства входят, куда отправлять обращения, время реакции, условия выезда и порядок передачи паролей при завершении договора. Копия паролей всегда должна оставаться у компании." },
      { title: "Кто проверяет резервные копии?", text: "Мало, чтобы копия создавалась: из неё нужно пробовать восстановиться. Хотя бы одна копия важных данных должна храниться в другом месте и не быть постоянно подключённой, тогда до неё не доберётся и вирус-шифровальщик." },
      { title: "Что подготовить до начала?", text: "Количество компьютеров и серверов, интернет-провайдера, используемые программы (бухгалтерия, касса, CRM) и три самые частые проблемы за последний месяц. С этими данными предложение будет точнее." }
    ],
    links: [{ href: "/support-plans", title: "Ежемесячные пакеты" }, { href: "/consultation", title: "Консультация" }, { href: "/security-check", title: "Тест безопасности" }]
  },
  "ustanovka-skud-i-face-id": {
    price: ["Количество дверей и турникетов", "Способ распознавания: карта, отпечаток, лицо или код", "Тип замка и состояние двери", "Нужна ли связь с учётом рабочего времени или другой программой"],
    guide: [
      { title: "Карта, отпечаток или лицо?", text: "Карта дешевле и быстрее, но её можно передать другому. Отпечаток плохо читается, если руки грязные или мокрые. Распознавание лица работает без рук и удобно для учёта прихода и ухода, но важны освещение и высота установки." },
      { title: "Какой замок подойдёт?", text: "Электромагнитный замок держит дверь, пока есть питание, и открывается при отключении, поэтому нужен резервный блок. Электромеханический может остаться закрытым и без тока. Дверь, через которую выходят люди, в аварийной ситуации обязана открываться изнутри." },
      { title: "Учёт рабочего времени", text: "Терминал записывает время прихода и ухода, отчёт можно получить на компьютере. Заранее определите смены, обед и правило опозданий, иначе отчёт станет поводом для споров." },
      { title: "Лицо и отпечаток это персональные данные", text: "Получите согласие сотрудников, определите, где хранятся данные и кто их видит, и удаляйте из системы уволенных сотрудников." }
    ],
    links: [{ href: "/products?category=face-id-va-biometrika", title: "Терминалы Face ID и биометрии" }, { href: "/products?category=kirish-nazorati", title: "Оборудование контроля доступа" }, { href: "/ru/uslugi/ustanovka-domofona", title: "Установка домофона" }]
  },
  "ustanovka-domofona": {
    price: ["Количество вызывных панелей и внутренних мониторов", "Есть ли кабель и какое расстояние", "Нужны ли замок, доводчик и блок питания", "Нужен ли вызов на телефон"],
    guide: [
      { title: "IP-домофон или обычный?", text: "Обычный видеодомофон проще и дешевле для одного дома. IP-домофон подключается к сети, может передавать вызов на телефон и работать вместе с видеонаблюдением. Для многоквартирного дома и офиса удобнее IP." },
      { title: "Замок и доводчик", text: "Сам домофон дверь не закрывает: электрический замок и доводчик подбирают отдельно. Если доводчик не подходит по весу двери, она хлопает или не закрывается до конца. Поэтому заранее сообщите ширину и вес двери." },
      { title: "Где ставить вызывную панель?", text: "Панель ставят примерно на высоте лица, там, где на неё не попадают дождь и прямое солнце. Если солнце светит в камеру, посетитель будет виден тёмным силуэтом." },
      { title: "Что будет при отключении света?", text: "Без резервного питания домофон не работает, а электромагнитный замок открывается. Для ворот и входной двери лучше сразу заложить блок с аккумулятором." }
    ],
    links: [{ href: "/products?category=domofonlar", title: "Домофоны и цены" }, { href: "/ru/uslugi/ustanovka-skud-i-face-id", title: "СКУД и Face ID" }, { href: "/request-service", title: "Оставить заявку" }]
  }
};
