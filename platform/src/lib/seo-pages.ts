export type SeoPage = {
  slug: string;
  twin: string;
  title: string;
  description: string;
  heading: string;
  intro: string;
  includesTitle: string;
  includes: string[];
  stepsTitle: string;
  steps: string[];
  faq: { q: string; a: string }[];
  cta: string;
  serviceName: string;
  /** The service in the database whose starting price the page shows; null when there is no such service. */
  serviceSlug: string | null;
};

/**
 * Pages written for search engines and for people who search for one job. The language is in the
 * address, because crawlers cannot switch the site's language. The claims stay limited to what the
 * company does; prices and promises are left to the written proposal.
 */
export const seoPagesUz: SeoPage[] = [
  {
    slug: "toshkentda-videokuzatuv-ornatish", twin: "ustanovka-videonablyudeniya-tashkent", serviceName: "Videokuzatuv o‘rnatish", serviceSlug: "videokuzatuv",
    title: "Toshkentda videokuzatuv o‘rnatish, kamera narxi | Tecsecure", description: "Ofis, do‘kon, ombor va uy uchun IP kameralarni loyihalash, o‘rnatish va sozlash. Yozuv saqlash va telefondan xavfsiz ko‘rish. Toshkent bo‘ylab.",
    heading: "Toshkentda videokuzatuv o‘rnatish", intro: "Ofis, do‘kon, ombor yoki uyingiz uchun kamera tizimini tanlaymiz, o‘rnatamiz va sozlaymiz. Tasvir aniq, yozuv kerakli muddat saqlanadi, telefondan ko‘rish esa xavfsiz bo‘ladi.",
    includesTitle: "Ishga nimalar kiradi", includes: ["Obyektni ko‘rish va kuzatuv nuqtalarini belgilash", "IP kamera, NVR va disk hajmini hisoblash", "Kabel yotqizish, PoE kommutator va montaj", "Telefon va kompyuterdan xavfsiz ko‘rishni sozlash", "Foydalanuvchilarga ko‘rsatma va topshirish"],
    stepsTitle: "Qanday ishlaymiz", steps: ["Ariza qoldirasiz yoki qo‘ng‘iroq qilasiz", "Obyektni ko‘rib, yozma taklif beramiz", "Kelishilgan muddatda o‘rnatib, sinab topshiramiz"],
    faq: [
      { q: "Yozuvlar necha kun saqlanadi?", a: "Bu kamera soni, tasvir sifati va disk hajmiga bog‘liq. Kerakli muddatni aytsangiz, disk hajmini shunga qarab hisoblaymiz." },
      { q: "Telefondan ko‘rsa bo‘ladimi?", a: "Ha. Kamerani internetga to‘g‘ridan-to‘g‘ri ochmasdan, xavfsiz usulda sozlaymiz." },
      { q: "Narxi qancha turadi?", a: "Narx kamera soni, kabel uzunligi va montaj sharoitiga bog‘liq. Obyektni ko‘rgach aniq taklif beramiz." }
    ],
    cta: "Narxni bilish"
  },
  {
    slug: "ofis-tarmogi-va-wifi-ornatish", twin: "lokalnaya-set-i-wifi-dlya-ofisa", serviceName: "Ofis tarmog‘i va Wi-Fi", serviceSlug: "ofis-tarmogi-va-wifi",
    title: "Ofis tarmog‘i va Wi-Fi o‘rnatish, Toshkent | Tecsecure", description: "Strukturalangan kabel tizimi, kommutator va butun ofisni qoplaydigan Wi-Fi. Internet sekinligi va uzilishlarni aniqlash va tuzatish.",
    heading: "Ofis tarmog‘i va Wi-Fi o‘rnatish", intro: "Internet tez-tez uzilyaptimi yoki Wi-Fi hamma joyga yetmayaptimi? Tarmog‘ingizni tekshiramiz, sababini topamiz va ishonchli tizim quramiz.",
    includesTitle: "Ishga nimalar kiradi", includes: ["Mavjud tarmoqni va Wi-Fi qamrovini tekshirish", "Kabel yo‘llari va tarmoq nuqtalarini rejalashtirish", "Router, kommutator va kirish nuqtalarini o‘rnatish", "Mehmon va ish tarmog‘ini ajratish", "Sinov natijalari va hujjatlarni topshirish"],
    stepsTitle: "Qanday ishlaymiz", steps: ["Vazifani va ish joylari sonini aytasiz", "Sxema va uskunalar ro‘yxatini kelishamiz", "Montaj, sozlash va sinovdan keyin topshiramiz"],
    faq: [
      { q: "Yangi kabel tortish shartmi?", a: "Har doim emas. Avval mavjud tarmoqni tekshiramiz, ko‘pincha sozlash va to‘g‘ri joylashtirish yetarli bo‘ladi." },
      { q: "Ish to‘xtab qoladimi?", a: "Ishni kelishilgan vaqtda, kerak bo‘lsa ish vaqtidan tashqari bajaramiz." },
      { q: "Taxminiy hajmni qanday bilaman?", a: "Saytimizdagi smeta kalkulyatorida bir daqiqada dastlabki ro‘yxatni olishingiz mumkin." }
    ],
    cta: "Ariza qoldirish"
  },
  {
    slug: "kiberxavfsizlik-auditi", twin: "audit-kiberbezopasnosti", serviceName: "Kiberxavfsizlik auditi", serviceSlug: "kiberxavfsizlik-auditi",
    title: "Kiberxavfsizlik auditi, Toshkent | Tecsecure", description: "Tarmoq, server va ilovalaringizdagi zaifliklarni topamiz va tushunarli hisobot beramiz. Faqat yozma ruxsat asosida.",
    heading: "Kiberxavfsizlik auditi", intro: "Kompaniyangizdagi zaif joylarni hujumchilardan oldin topamiz. Natijada xavf darajasi va nimani birinchi tuzatish kerakligi yozilgan tushunarli hisobot olasiz.",
    includesTitle: "Ishga nimalar kiradi", includes: ["Qamrov va yozma ruxsatni kelishish", "Tarmoq, server va ilovalarni tekshirish", "Har bir topilma bo‘yicha xavf darajasi va dalil", "Rahbariyat uchun qisqa xulosa", "Tuzatish rejasi va qayta tekshiruv"],
    stepsTitle: "Qanday ishlaymiz", steps: ["Nimani tekshirishni birga belgilaymiz", "Kelishilgan vaqtda tekshiruv o‘tkazamiz", "Hisobotni topshirib, tuzatishda yordam beramiz"],
    faq: [
      { q: "Ishimizga xalaqit beradimi?", a: "Tekshiruv vaqti va usullari oldindan kelishiladi, faol ishlayotgan tizimlar ehtiyotkorlik bilan tekshiriladi." },
      { q: "Audit to‘liq xavfsizlikni kafolatlaydimi?", a: "Yo‘q. Audit tekshiruv vaqtidagi holatni ko‘rsatadi va eng muhim xavflarni kamaytirishga yordam beradi." },
      { q: "Qayerdan boshlasam bo‘ladi?", a: "Saytimizdagi 10 savollik xavfsizlik testini topshiring, u qaysi yo‘nalishga e’tibor berish kerakligini ko‘rsatadi." }
    ],
    cta: "Audit narxini so‘rash"
  },
  {
    slug: "kompaniyalar-uchun-it-yordam", twin: "it-podderzhka-dlya-kompanii", serviceName: "Kompaniyalar uchun IT yordam", serviceSlug: "oylik-it-yordam",
    title: "Kompaniyalar uchun oylik IT yordam, Toshkent | Tecsecure", description: "Doimiy IT xodim o‘rniga oylik xizmat: tarmoq, kompyuter, server va xavfsizlik nazorati, monitoring va tezkor yordam.",
    heading: "Kompaniyalar uchun oylik IT yordam", intro: "Doimiy IT xodim yollash qimmatmi yoki bitta odam hamma ishga ulgurmayaptimi? Tarmoq, kompyuter va serverlaringizni bizga topshiring, siz ishingizga e’tibor bering.",
    includesTitle: "Ishga nimalar kiradi", includes: ["Xodimlarga masofaviy va joyida yordam", "Tarmoq va qurilmalar monitoringi", "Zaxira nusxalar nazorati", "Xavfsizlik yangilanishlari", "Oylik holat hisoboti"],
    stepsTitle: "Qanday ishlaymiz", steps: ["Tizimlaringizni ko‘rib chiqamiz", "Xizmat ko‘lami va narxni yozma kelishamiz", "Monitoring ulanib, yordam boshlanadi"],
    faq: [
      { q: "Qaysi kompaniyalarga mos?", a: "Doimiy IT bo‘limi bo‘lmagan yoki IT xodimiga yordam kerak bo‘lgan kichik va o‘rta kompaniyalarga." },
      { q: "Javob muddati qancha?", a: "Muddatlar tanlangan paketga qarab shartnomada aniq yoziladi." },
      { q: "Shartnomasiz sinab ko‘rsa bo‘ladimi?", a: "Avval tizimingizni ko‘rib chiqamiz va bir martalik ishdan boshlash mumkinligini kelishamiz." }
    ],
    cta: "Paketni tanlash"
  },
  {
    slug: "kirish-nazorati-va-face-id-ornatish", twin: "ustanovka-skud-i-face-id", serviceName: "Kirish nazorati va Face ID", serviceSlug: "kirish-nazorati",
    title: "Kirish nazorati va Face ID o‘rnatish, Toshkent | Tecsecure", description: "Ofis, ombor va o‘quv markazi uchun karta, barmoq izi yoki yuz orqali kirish tizimi: terminal, qulf va ish vaqti hisobini o‘rnatish va sozlash.",
    heading: "Kirish nazorati va Face ID o‘rnatish", intro: "Kim, qachon va qaysi eshikdan kirganini bilib turasiz. Karta, barmoq izi yoki yuz orqali kirish tizimini eshigingizga moslab tanlaymiz, o‘rnatamiz va sozlaymiz.",
    includesTitle: "Ishga nimalar kiradi", includes: ["Eshiklarni ko‘rish va tanish usulini tanlash", "Terminal, kontroller va qulfni o‘rnatish", "Zaxira quvvat va chiqish tugmasini ulash", "Xodimlarni kiritish va huquqlarni sozlash", "Hisobot olishni o‘rgatish va topshirish"],
    stepsTitle: "Qanday ishlaymiz", steps: ["Eshiklar va xodimlar sonini aytasiz", "Joyni ko‘rib, yozma taklif beramiz", "O‘rnatamiz, xodimlarni kiritamiz va sinab topshiramiz"],
    faq: [
      { q: "Mavjud eshikka o‘rnatsa bo‘ladimi?", a: "Ko‘p hollarda ha. Qulf turi eshik materiali va ochilish tomoniga qarab tanlanadi, shuning uchun avval eshikni ko‘ramiz." },
      { q: "Ish vaqtini hisoblab beradimi?", a: "Buning uchun mo‘ljallangan terminal tanlansa, ha: kelish va ketish vaqti yoziladi va hisobot olinadi." },
      { q: "Tok o‘chsa eshik ochilib qoladimi?", a: "Bu qulf turiga bog‘liq. Elektromagnit qulf uchun zaxira quvvat bloki qo‘yiladi, shunda tizim ma’lum vaqt ishlab turadi." }
    ],
    cta: "Narxni bilish"
  },
  {
    slug: "domofon-ornatish", twin: "ustanovka-domofona", serviceName: "Domofon o‘rnatish", serviceSlug: null,
    title: "Domofon o‘rnatish, Toshkent | Tecsecure", description: "Hovli, xonadon va ofis uchun videodomofon va IP domofon: chaqiruv paneli, monitor, elektr qulf va eshik yopqichini tanlash, o‘rnatish va sozlash.",
    heading: "Domofon o‘rnatish, Toshkent", intro: "Eshik oldida kim turganini ko‘rib, xonadan chiqmasdan ochasiz. Hovli, xonadon yoki ofis uchun domofon va qulfni birga tanlab, o‘rnatib beramiz.",
    includesTitle: "Ishga nimalar kiradi", includes: ["Eshik va darvozani ko‘rish, domofon turini tanlash", "Chaqiruv paneli va ichki monitorni o‘rnatish", "Elektr qulf, yopqich va quvvat blokini ulash", "Model qo‘llasa, telefonga qo‘ng‘iroqni sozlash", "Tekshirish va foydalanishni ko‘rsatish"],
    stepsTitle: "Qanday ishlaymiz", steps: ["Eshik rasmini yoki manzilni yuborasiz", "Mos to‘plam va narxni kelishamiz", "O‘rnatib, birga sinab ko‘ramiz"],
    faq: [
      { q: "Domofonni o‘zim sotib olsam, o‘rnatib berasizmi?", a: "Avval modelini ayting: qulf va kabelga mosligini tekshirib, o‘rnatish mumkinligini aytamiz." },
      { q: "Telefondan eshikni ochsa bo‘ladimi?", a: "Model buni qo‘llasa va internet bo‘lsa, ha. Bunday kirishni faqat kuchli parol bilan sozlaymiz." },
      { q: "Narxi qancha turadi?", a: "Domofon modeli, qulf turi va kabel masofasiga bog‘liq. Uskunalar narxi do‘konimizda ko‘rsatilgan, o‘rnatish narxini joyni ko‘rgach aytamiz." }
    ],
    cta: "Narxni bilish"
  }
];

export const seoPagesRu: SeoPage[] = [
  {
    slug: "ustanovka-videonablyudeniya-tashkent", twin: "toshkentda-videokuzatuv-ornatish", serviceName: "Установка видеонаблюдения", serviceSlug: "videokuzatuv",
    title: "Установка видеонаблюдения в Ташкенте, цена | Tecsecure", description: "Проектирование, монтаж и настройка IP-камер для офиса, магазина, склада и дома. Хранение записей и безопасный просмотр с телефона. По всему Ташкенту.",
    heading: "Установка видеонаблюдения в Ташкенте", intro: "Подберём, установим и настроим систему камер для офиса, магазина, склада или дома. Чёткая картинка, запись хранится нужный срок, а просмотр с телефона безопасен.",
    includesTitle: "Что входит в работу", includes: ["Осмотр объекта и выбор точек наблюдения", "Расчёт IP-камер, NVR и объёма дисков", "Прокладка кабеля, PoE-коммутатор и монтаж", "Настройка безопасного просмотра с телефона и компьютера", "Инструктаж пользователей и сдача системы"],
    stepsTitle: "Как мы работаем", steps: ["Вы оставляете заявку или звоните", "Осматриваем объект и даём письменное предложение", "Устанавливаем в согласованный срок, проверяем и сдаём"],
    faq: [
      { q: "Сколько дней хранятся записи?", a: "Это зависит от количества камер, качества изображения и объёма дисков. Назовите нужный срок, и мы рассчитаем диски под него." },
      { q: "Можно ли смотреть с телефона?", a: "Да. Настраиваем безопасным способом, не открывая камеры напрямую в интернет." },
      { q: "Сколько это стоит?", a: "Цена зависит от количества камер, длины кабеля и условий монтажа. Точное предложение дадим после осмотра объекта." }
    ],
    cta: "Узнать цену"
  },
  {
    slug: "lokalnaya-set-i-wifi-dlya-ofisa", twin: "ofis-tarmogi-va-wifi-ornatish", serviceName: "Локальная сеть и Wi-Fi", serviceSlug: "ofis-tarmogi-va-wifi",
    title: "Локальная сеть и Wi-Fi для офиса, Ташкент | Tecsecure", description: "Структурированная кабельная система, коммутаторы и Wi-Fi на весь офис. Поиск и устранение причин медленного интернета и обрывов связи.",
    heading: "Локальная сеть и Wi-Fi для офиса", intro: "Интернет часто обрывается или Wi-Fi не достаёт до всех мест? Проверим сеть, найдём причину и построим надёжную систему.",
    includesTitle: "Что входит в работу", includes: ["Проверка текущей сети и покрытия Wi-Fi", "Планирование кабельных трасс и сетевых точек", "Установка роутера, коммутаторов и точек доступа", "Разделение гостевой и рабочей сети", "Результаты проверки и документы при сдаче"],
    stepsTitle: "Как мы работаем", steps: ["Вы описываете задачу и количество рабочих мест", "Согласуем схему и список оборудования", "Монтаж, настройка и сдача после проверки"],
    faq: [
      { q: "Обязательно ли прокладывать новый кабель?", a: "Не всегда. Сначала проверяем текущую сеть: часто достаточно настройки и правильного размещения." },
      { q: "Придётся ли останавливать работу?", a: "Работы проводим в согласованное время, при необходимости вне рабочего дня." },
      { q: "Как узнать примерный объём?", a: "В калькуляторе сметы на сайте можно за минуту получить предварительный список." }
    ],
    cta: "Оставить заявку"
  },
  {
    slug: "audit-kiberbezopasnosti", twin: "kiberxavfsizlik-auditi", serviceName: "Аудит кибербезопасности", serviceSlug: "kiberxavfsizlik-auditi",
    title: "Аудит кибербезопасности, Ташкент | Tecsecure", description: "Находим уязвимости в сети, на серверах и в приложениях и даём понятный отчёт. Только с письменного разрешения.",
    heading: "Аудит кибербезопасности", intro: "Найдём слабые места вашей компании раньше злоумышленников. На выходе понятный отчёт: уровень риска и что исправить в первую очередь.",
    includesTitle: "Что входит в работу", includes: ["Согласование охвата и письменного разрешения", "Проверка сети, серверов и приложений", "Уровень риска и доказательство по каждой находке", "Краткий вывод для руководства", "План устранения и повторная проверка"],
    stepsTitle: "Как мы работаем", steps: ["Вместе определяем, что проверять", "Проводим проверку в согласованное время", "Сдаём отчёт и помогаем с исправлениями"],
    faq: [
      { q: "Помешает ли это работе?", a: "Время и методы проверки согласуются заранее, а рабочие системы проверяются осторожно." },
      { q: "Гарантирует ли аудит полную безопасность?", a: "Нет. Аудит показывает состояние на момент проверки и помогает снизить главные риски." },
      { q: "С чего можно начать?", a: "Пройдите на сайте тест безопасности из 10 вопросов: он покажет, на что обратить внимание." }
    ],
    cta: "Узнать цену аудита"
  },
  {
    slug: "it-podderzhka-dlya-kompanii", twin: "kompaniyalar-uchun-it-yordam", serviceName: "IT-поддержка для компаний", serviceSlug: "oylik-it-yordam",
    title: "Ежемесячная IT-поддержка для компаний, Ташкент | Tecsecure", description: "Вместо штатного IT-специалиста ежемесячный сервис: сеть, компьютеры, серверы и безопасность, мониторинг и быстрая помощь.",
    heading: "Ежемесячная IT-поддержка для компаний", intro: "Штатный IT-специалист обходится дорого или один человек не успевает? Доверьте нам сеть, компьютеры и серверы, а сами занимайтесь бизнесом.",
    includesTitle: "Что входит в работу", includes: ["Удалённая помощь и выезд к сотрудникам", "Мониторинг сети и устройств", "Контроль резервных копий", "Обновления безопасности", "Ежемесячный отчёт о состоянии"],
    stepsTitle: "Как мы работаем", steps: ["Изучаем ваши системы", "Письменно согласуем объём и цену", "Подключаем мониторинг и начинаем поддержку"],
    faq: [
      { q: "Кому это подходит?", a: "Малым и средним компаниям без постоянного IT-отдела или когда IT-специалисту нужна помощь." },
      { q: "Какое время реакции?", a: "Сроки зависят от выбранного пакета и указываются в договоре." },
      { q: "Можно ли попробовать без договора?", a: "Сначала изучим вашу систему и согласуем, можно ли начать с разовой работы." }
    ],
    cta: "Выбрать пакет"
  },
  {
    slug: "ustanovka-skud-i-face-id", twin: "kirish-nazorati-va-face-id-ornatish", serviceName: "СКУД и Face ID", serviceSlug: "kirish-nazorati",
    title: "Установка СКУД и Face ID в Ташкенте | Tecsecure", description: "Контроль доступа для офиса, склада и учебного центра: вход по карте, отпечатку или лицу. Установка терминала, замка и учёта рабочего времени.",
    heading: "Установка СКУД и Face ID в Ташкенте", intro: "Вы знаете, кто, когда и через какую дверь вошёл. Подберём под вашу дверь вход по карте, отпечатку или лицу, установим и настроим.",
    includesTitle: "Что входит в работу", includes: ["Осмотр дверей и выбор способа распознавания", "Установка терминала, контроллера и замка", "Подключение резервного питания и кнопки выхода", "Внесение сотрудников и настройка прав", "Обучение отчётам и сдача системы"],
    stepsTitle: "Как мы работаем", steps: ["Вы сообщаете число дверей и сотрудников", "Осматриваем место и даём письменное предложение", "Устанавливаем, вносим сотрудников, проверяем и сдаём"],
    faq: [
      { q: "Можно ли поставить на существующую дверь?", a: "В большинстве случаев да. Замок выбирают по материалу двери и стороне открывания, поэтому сначала осматриваем дверь." },
      { q: "Считает ли система рабочее время?", a: "Да, если выбран терминал с такой функцией: он записывает приход и уход и формирует отчёт." },
      { q: "Откроется ли дверь при отключении света?", a: "Зависит от типа замка. Для электромагнитного ставят резервный блок питания, и система некоторое время продолжает работать." }
    ],
    cta: "Узнать цену"
  },
  {
    slug: "ustanovka-domofona", twin: "domofon-ornatish", serviceName: "Установка домофона", serviceSlug: null,
    title: "Установка домофона в Ташкенте | Tecsecure", description: "Видеодомофоны и IP-домофоны для частного дома, квартиры и офиса: подбор, установка и настройка вызывной панели, монитора, замка и доводчика.",
    heading: "Установка домофона в Ташкенте", intro: "Видите, кто стоит у двери, и открываете, не выходя из комнаты. Подберём домофон и замок вместе и установим в доме, квартире или офисе.",
    includesTitle: "Что входит в работу", includes: ["Осмотр двери или ворот и выбор типа домофона", "Установка вызывной панели и внутреннего монитора", "Подключение электрического замка, доводчика и питания", "Настройка вызова на телефон, если модель это умеет", "Проверка и показ, как пользоваться"],
    stepsTitle: "Как мы работаем", steps: ["Вы отправляете фото двери или адрес", "Согласуем комплект и цену", "Устанавливаем и проверяем вместе с вами"],
    faq: [
      { q: "Установите домофон, который я купил сам?", a: "Сначала сообщите модель: проверим, подходит ли она к замку и кабелю, и скажем, возможна ли установка." },
      { q: "Можно ли открыть дверь с телефона?", a: "Да, если модель это поддерживает и есть интернет. Настраиваем такой доступ только с надёжным паролем." },
      { q: "Сколько это стоит?", a: "Зависит от модели, типа замка и длины кабеля. Цены оборудования указаны в магазине, стоимость установки назовём после осмотра." }
    ],
    cta: "Узнать цену"
  }
];

export const SEO_UZ_BASE = "/xizmat";
export const SEO_RU_BASE = "/ru/uslugi";

/** The landing page that speaks for a service in search, so /services/[slug] does not compete with it. */
export function landingPathOf(serviceSlug: string): string | null {
  const page = seoPagesUz.find((item) => item.serviceSlug === serviceSlug);
  return page ? `${SEO_UZ_BASE}/${page.slug}` : null;
}
