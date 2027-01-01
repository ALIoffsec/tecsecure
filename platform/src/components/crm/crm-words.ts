import type { PipelineStage } from "@/lib/crm";
import type { Attention, CrmRole, CrmSource, LostReason, TaskKind } from "@/lib/crm-rules";

/** Every word of the CRM pages, in the site's three languages. */
const uz = {
  tabs: { day: "Ish kunim", requests: "Arizalar", team: "Jamoa", settings: "Sozlamalar" }, sections: "CRM sahifalari",
  failed: "Bajarilmadi. Qayta urinib ko‘ring.", saved: "Saqlandi.", save: "Saqlash", cancel: "Bekor qilish", nobody: "Mas’ul yo‘q", all: "Hammasi",
  stages: { new: "Yangi", review: "Aniqlanmoqda", quoted: "Taklif yuborildi", accepted: "Kelishildi", working: "Ish bajarilmoqda", done: "Yakunlandi" } as Record<PipelineStage, string>,
  roles: { HEAD: "Rahbar", MANAGER: "Menejer", OPERATOR: "Operator", TECHNICIAN: "Montajchi" } as Record<CrmRole, string>,
  lost: { PRICE: "Narx to‘g‘ri kelmadi", COMPETITOR: "Boshqa firmani tanladi", NO_ANSWER: "Javob bermayapti", POSTPONED: "Keyinga qoldirdi", NOT_NEEDED: "Endi kerak emas", AREA: "Hududimizdan tashqarida", DUPLICATE: "Takroriy ariza", OTHER: "Boshqa sabab" } as Record<LostReason, string>,
  sources: { SITE: "Sayt", PHONE: "Telefon", TELEGRAM: "Telegram", INSTAGRAM: "Instagram", REFERRAL: "Tavsiya", REPEAT: "Doimiy mijoz", OFFICE: "Ofisga keldi", OTHER: "Boshqa" } as Record<CrmSource, string>,
  kinds: { CALL: "Qo‘ng‘iroq", VISIT: "Borish", QUOTE: "Taklif", MESSAGE: "Xabar", OTHER: "Boshqa" } as Record<TaskKind, string>,
  attention: { LATE: "Javob kechikdi", TASK_LATE: "Vazifa muddati o‘tdi", NO_TASK: "Keyingi qadam yo‘q", STUCK: "Turib qolgan" } as Record<Attention, string>,
  high: "Shoshilinch", som: "so‘m", noName: "Ismi yozilmagan", call: "Qo‘ng‘iroq qilish", take: "O‘zimga olish", open: "Ochish",
  left: "qoldi", late: "kechikdi", units: { m: "daq", h: "soat", d: "kun" },
  day: {
    present: "Ishdaman", away: "Ishda emasman", presentHint: "Yangi arizalar sizga navbat bilan keladi.", awayHint: "Sizga yangi ariza biriktirilmaydi.", until: "qaytish", awayFor: "Qachongacha?", awayToday: "Ertagacha", awayWeek: "Bir hafta", awayOpen: "O‘zim yoqaman",
    mine: "Meniki", team: "Butun jamoa", add: "Yangi ariza", waiting: "Birinchi javobni kutmoqda", tasks: "Bugungi vazifalar", visits: "Bugungi tashriflar", noTask: "Keyingi qadami yo‘q", stuck: "Bir bosqichda turib qolgan",
    waitingEmpty: "Javobsiz ariza yo‘q.", tasksEmpty: "Bugunga vazifa yo‘q.", all: "Barchasini ko‘rish", other: "Boshqa navbatlar", search: "Mijozni topish", searchHint: "Ism, telefon, pochta yoki raqam", find: "Qidirish", none: "Topilmadi.",
    noRole: "Sizga hali CRM roli berilmagan, shuning uchun yangi arizalar sizga avtomatik biriktirilmaydi.", setRoles: "Rollarni belgilash"
  },
  list: {
    board: "Doska", list: "Ro‘yxat", search: "Ism, telefon, shahar yoki raqam", who: "Mas’ul", anyone: "Har kim", mine: "Menga tegishli", free: "Mas’uli yo‘q", service: "Xizmat", anyService: "Barcha xizmatlar", state: "Holat", states: { open: "Ochiq", won: "Yakunlangan", lost: "Yo‘qotilgan", all: "Hammasi" },
    clear: "Tozalash", empty: "Bo‘sh", none: "Bu shartlarga mos ariza yo‘q.", move: "Ko‘chirish", lose: "Yo‘qotildi…", jump: "Bu bosqichga to‘g‘ridan-to‘g‘ri o‘tib bo‘lmaydi.", shown: "ko‘rsatilgan", found: "ta ariza", prev: "Oldingi", next: "Keyingi", filters: "Saralash"
  },
  lose: { title: "Ariza nega yo‘qotildi?", hint: "Sabab faqat xodimlarga ko‘rinadi va hisobotga tushadi.", note: "Mijozga izoh (ixtiyoriy, mijoz ko‘radi)", reject: "Rad etish", cancelWork: "Ishni bekor qilish" },
  create: { title: "Yangi ariza", name: "Mijoz ismi", phone: "Telefon", city: "Shahar", place: "Manzil", about: "Mijozga nima kerak?", source: "Qayerdan keldi", amount: "Taxminiy summa (so‘m)", give: "Kimga beriladi", auto: "Navbatdagi xodimga", me: "O‘zimga", submit: "Arizani saqlash" },
  one: {
    back: "Arizalar", next: "Keyingi qadam", nextHint: "Har bir ochiq arizada keyingi qadam bo‘lsin: shunda mijoz unutilmaydi.", plan: "Qadam qo‘shish", what: "Nima qilish kerak?", when: "Qachon", whom: "Kim bajaradi", me: "O‘zim", quick: { hour: "1 soatdan keyin", tomorrow: "Ertaga 10:00", three: "3 kundan keyin" },
    done: "Bajarildi", result: "Natijasi (ixtiyoriy)", finish: "Yakunlash", doneTasks: "Bajarilgan qadamlar", about: "Mijoz so‘rovi", address: "Manzil", org: "Tashkilot", budget: "Byudjet", contact: "Bog‘lanish vaqti", map: "Xaritada",
    chat: "Suhbatni ochish", customer: "Mijoz kartasi", guest: "Saytda hisobi yo‘q", earlier: "oldingi arizasi bor", stage: "Bosqich", status: "Aniq holat", change: "Holatni o‘zgartirish", note: "Izoh (mijoz ko‘radi)", closedLost: "Yo‘qotilgan", reason: "Sabab",
    team: "Kim ishlaydi", responsible: "Mas’ul", giveBack: "Navbatga qaytarish", technician: "Montajchi", noTechnician: "Belgilanmagan", visit: "Borish vaqti", setVisit: "Belgilash", money: "Summa", amount: "Kutilayotgan summa (so‘m)", quote: "Oxirgi taklif", project: "Loyiha", toQuotes: "Takliflarga o‘tish", source: "Manba", priority: "Shoshilinch deb belgilash",
    firstReply: "Birinchi javob", due: "muddati", answered: "berildi", passes: "marta boshqa xodimga o‘tgan", history: "Tarix", client: "Mijoz", system: "Tizim", taken: "Bu ariza hali hech kimga biriktirilmagan. Ishlash uchun avval o‘zingizga oling.", badAmount: "Summani faqat raqam bilan yozing."
  },
  team: {
    period: "Davr", days: "kun", received: "Kelgan arizalar", won: "Kelishilgan", lostN: "Yo‘qotilgan", rate: "Natijadorlik", rateHint: "Hal bo‘lgan arizalarning kelishilgan qismi", expected: "Kutilayotgan tushum", expectedHint: "Ochiq arizalar summasi, bosqich ehtimoli bilan", priced: "arizada summa yozilgan",
    people: "Xodimlar", person: "Xodim", now: "Hozir ochiq", late: "Kechikkan vazifa", reply: "Javob tezligi", inTime: "O‘z vaqtida", income: "Kelishilgan summa", freeN: "ta ochiq arizaning mas’uli yo‘q", show: "Ko‘rish", funnel: "Arizalar qayergacha yetdi", losses: "Nega yo‘qotildi", sources: "Qayerdan keldi", noData: "Bu davrda ma’lumot yo‘q.", noReason: "Sabab yozilmagan", median: "o‘rtacha (mediana)", presentNow: "Ishda", awayNow: "Ishda emas", min: "daq"
  },
  set: {
    rolesTitle: "Xodimlar va rollar", rolesHint: "Rol kim nimani ko‘rishi va yangi arizalar kimga borishini belgilaydi. Roli yo‘q xodim avvalgidek barcha arizalarni ko‘radi, lekin unga avtomatik ariza bormaydi.",
    noRole: "Rolsiz", admin: "administrator", noModule: "“Arizalar” ruxsati yo‘q", giveModule: "Ruxsat berish", noTelegram: "Telegram ulanmagan: xabar bormaydi", receives: "Yangi arizalarni avtomatik olsin", capacity: "Bir vaqtda ko‘pi bilan (0 — cheklovsiz)", services: "Faqat shu xizmatlar (bo‘sh — hammasi)", regions: "Shaharlar, vergul bilan (bo‘sh — hammasi)", details: "Yuklama, xizmat va hudud",
    about: { HEAD: "Hamma arizani va jamoa natijasini ko‘radi, istalganini istalgan xodimga beradi.", MANAGER: "O‘z arizalarini va mas’uli yo‘qlarini ko‘radi. Mijoz bilan narxni kelishadi, ishni oxirigacha olib boradi.", OPERATOR: "Qo‘ng‘iroqqa javob beradi, ariza yozadi, tafsilotni aniqlaydi va topshiradi. Summalarni ko‘rmaydi.", TECHNICIAN: "Faqat o‘ziga topshirilgan ishlarni ko‘radi: manzil, vaqt, izoh. Ish boshlandi va yakunlandi deb belgilaydi." } as Record<CrmRole, string>,
    rulesTitle: "Arizalarni taqsimlash", auto: "Yangi arizani xodimga avtomatik biriktirish", method: "Kimga beriladi", turn: "Navbat bilan, teng", load: "Kimda ish kam bo‘lsa, o‘shanga", sticky: "Qaytgan mijoz avvalgi xodimiga tushsin", order: "Tartib: avval mijozning oldingi xodimi, keyin shu xizmat va shaharni oladiganlar, so‘ng navbat yoki yuklama. Ishda bo‘lmagan va yuklamasi to‘lgan xodim o‘tkazib yuboriladi.",
    replyTitle: "Javob berish muddati", reply: "Birinchi javob uchun ish vaqti (daqiqa, 0 — muddatsiz)", passes: "Javobsiz ariza necha marta keyingi xodimga o‘tsin", thenHead: "Shundan keyin ham javob bo‘lmasa, rahbar va adminlar guruhiga xabar boradi.", hours: "Ish vaqti", from: "dan", to: "gacha", days: "Ish kunlari", dayNames: ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"], stuck: "Necha kundan keyin “turib qolgan” hisoblansin", chances: "Bosqichlar ehtimoli, %", chancesHint: "Kutilayotgan tushum shu foizlar bilan hisoblanadi. O‘z tajribangizga moslang."
  }
};
type Words = typeof uz;

const ru: Words = {
  tabs: { day: "Мой день", requests: "Заявки", team: "Команда", settings: "Настройки" }, sections: "Страницы CRM",
  failed: "Не получилось. Попробуйте ещё раз.", saved: "Сохранено.", save: "Сохранить", cancel: "Отмена", nobody: "Без ответственного", all: "Все",
  stages: { new: "Новая", review: "Уточняется", quoted: "Предложение отправлено", accepted: "Согласовано", working: "В работе", done: "Завершено" },
  roles: { HEAD: "Руководитель", MANAGER: "Менеджер", OPERATOR: "Оператор", TECHNICIAN: "Монтажник" },
  lost: { PRICE: "Не подошла цена", COMPETITOR: "Выбрал другую компанию", NO_ANSWER: "Не отвечает", POSTPONED: "Отложил", NOT_NEEDED: "Больше не нужно", AREA: "Вне нашей зоны", DUPLICATE: "Повторная заявка", OTHER: "Другая причина" },
  sources: { SITE: "Сайт", PHONE: "Телефон", TELEGRAM: "Telegram", INSTAGRAM: "Instagram", REFERRAL: "Рекомендация", REPEAT: "Постоянный клиент", OFFICE: "Пришёл в офис", OTHER: "Другое" },
  kinds: { CALL: "Звонок", VISIT: "Выезд", QUOTE: "Предложение", MESSAGE: "Сообщение", OTHER: "Другое" },
  attention: { LATE: "Ответ просрочен", TASK_LATE: "Задача просрочена", NO_TASK: "Нет следующего шага", STUCK: "Застряла" },
  high: "Срочно", som: "сум", noName: "Имя не указано", call: "Позвонить", take: "Взять себе", open: "Открыть",
  left: "осталось", late: "опоздание", units: { m: "мин", h: "ч", d: "дн" },
  day: {
    present: "Я на работе", away: "Меня нет", presentHint: "Новые заявки приходят вам по очереди.", awayHint: "Новые заявки вам не назначаются.", until: "вернусь", awayFor: "До какого времени?", awayToday: "До завтра", awayWeek: "На неделю", awayOpen: "Включу сам",
    mine: "Мои", team: "Вся команда", add: "Новая заявка", waiting: "Ждут первого ответа", tasks: "Задачи на сегодня", visits: "Выезды сегодня", noTask: "Без следующего шага", stuck: "Застряли на одном этапе",
    waitingEmpty: "Заявок без ответа нет.", tasksEmpty: "На сегодня задач нет.", all: "Показать все", other: "Другие очереди", search: "Найти клиента", searchHint: "Имя, телефон, почта или номер", find: "Найти", none: "Ничего не найдено.",
    noRole: "Вам ещё не назначена роль в CRM, поэтому новые заявки не приходят вам автоматически.", setRoles: "Назначить роли"
  },
  list: {
    board: "Доска", list: "Список", search: "Имя, телефон, город или номер", who: "Ответственный", anyone: "Любой", mine: "Мои", free: "Без ответственного", service: "Услуга", anyService: "Все услуги", state: "Состояние", states: { open: "Открытые", won: "Завершённые", lost: "Потерянные", all: "Все" },
    clear: "Сбросить", empty: "Пусто", none: "Нет заявок с такими условиями.", move: "Перенести", lose: "Потеряна…", jump: "На этот этап нельзя перейти напрямую.", shown: "показано", found: "заявок", prev: "Назад", next: "Дальше", filters: "Фильтр"
  },
  lose: { title: "Почему заявка потеряна?", hint: "Причину видят только сотрудники, она попадает в отчёт.", note: "Комментарий клиенту (необязательно, клиент увидит)", reject: "Отклонить", cancelWork: "Отменить работу" },
  create: { title: "Новая заявка", name: "Имя клиента", phone: "Телефон", city: "Город", place: "Адрес", about: "Что нужно клиенту?", source: "Откуда пришла", amount: "Примерная сумма (сум)", give: "Кому передать", auto: "Следующему по очереди", me: "Мне", submit: "Сохранить заявку" },
  one: {
    back: "Заявки", next: "Следующий шаг", nextHint: "У каждой открытой заявки должен быть следующий шаг: так клиента не забудут.", plan: "Добавить шаг", what: "Что сделать?", when: "Когда", whom: "Кто делает", me: "Я", quick: { hour: "Через час", tomorrow: "Завтра в 10:00", three: "Через 3 дня" },
    done: "Сделано", result: "Результат (необязательно)", finish: "Завершить", doneTasks: "Сделанные шаги", about: "Запрос клиента", address: "Адрес", org: "Организация", budget: "Бюджет", contact: "Когда связаться", map: "На карте",
    chat: "Открыть переписку", customer: "Карточка клиента", guest: "Нет аккаунта на сайте", earlier: "предыдущих заявок", stage: "Этап", status: "Точный статус", change: "Изменить статус", note: "Комментарий (видит клиент)", closedLost: "Потеряна", reason: "Причина",
    team: "Кто работает", responsible: "Ответственный", giveBack: "Вернуть в очередь", technician: "Монтажник", noTechnician: "Не назначен", visit: "Время выезда", setVisit: "Назначить", money: "Сумма", amount: "Ожидаемая сумма (сум)", quote: "Последнее предложение", project: "Проект", toQuotes: "К предложениям", source: "Источник", priority: "Отметить срочной",
    firstReply: "Первый ответ", due: "срок", answered: "дан", passes: "раз передана другому", history: "История", client: "Клиент", system: "Система", taken: "Заявка ещё никому не назначена. Чтобы работать с ней, сначала возьмите её себе.", badAmount: "Укажите сумму только цифрами."
  },
  team: {
    period: "Период", days: "дней", received: "Пришло заявок", won: "Согласовано", lostN: "Потеряно", rate: "Результативность", rateHint: "Доля согласованных среди решённых заявок", expected: "Ожидаемая выручка", expectedHint: "Сумма открытых заявок с учётом вероятности этапа", priced: "заявок с суммой",
    people: "Сотрудники", person: "Сотрудник", now: "Сейчас открыто", late: "Просрочено задач", reply: "Скорость ответа", inTime: "Вовремя", income: "Согласованная сумма", freeN: "открытых заявок без ответственного", show: "Показать", funnel: "До какого этапа дошли", losses: "Почему потеряны", sources: "Откуда пришли", noData: "За этот период данных нет.", noReason: "Причина не указана", median: "медиана", presentNow: "На работе", awayNow: "Отсутствует", min: "мин"
  },
  set: {
    rolesTitle: "Сотрудники и роли", rolesHint: "Роль решает, кто что видит и кому идут новые заявки. Сотрудник без роли видит все заявки, как раньше, но автоматически их не получает.",
    noRole: "Без роли", admin: "администратор", noModule: "Нет доступа к разделу «Заявки»", giveModule: "Дать доступ", noTelegram: "Telegram не привязан: сообщения не придут", receives: "Получает новые заявки автоматически", capacity: "Не больше одновременно (0 — без ограничения)", services: "Только эти услуги (пусто — все)", regions: "Города через запятую (пусто — все)", details: "Нагрузка, услуги и города",
    about: { HEAD: "Видит все заявки и результаты команды, передаёт любую заявку любому сотруднику.", MANAGER: "Видит свои заявки и те, что без ответственного. Согласует цену с клиентом и ведёт работу до конца.", OPERATOR: "Отвечает на звонки, записывает заявки, уточняет детали и передаёт дальше. Сумм не видит.", TECHNICIAN: "Видит только порученные ему работы: адрес, время, заметки. Отмечает начало и завершение работы." },
    rulesTitle: "Распределение заявок", auto: "Назначать новые заявки автоматически", method: "Кому передавать", turn: "По очереди, поровну", load: "У кого меньше работы", sticky: "Вернувшийся клиент попадает к прежнему сотруднику", order: "Порядок: сначала прежний сотрудник клиента, затем те, кто берёт эту услугу и город, затем очередь или нагрузка. Отсутствующие и полностью загруженные пропускаются.",
    replyTitle: "Срок ответа", reply: "Рабочее время на первый ответ (минут, 0 — без срока)", passes: "Сколько раз передавать заявку без ответа следующему", thenHead: "Если ответа всё равно нет, сообщение получают руководитель и группа админов.", hours: "Рабочее время", from: "с", to: "до", days: "Рабочие дни", dayNames: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"], stuck: "Через сколько дней заявка считается застрявшей", chances: "Вероятность по этапам, %", chancesHint: "По этим процентам считается ожидаемая выручка. Подстройте под свой опыт."
  }
};

const en: Words = {
  tabs: { day: "My day", requests: "Requests", team: "Team", settings: "Settings" }, sections: "CRM pages",
  failed: "That did not work. Try again.", saved: "Saved.", save: "Save", cancel: "Cancel", nobody: "Nobody responsible", all: "All",
  stages: { new: "New", review: "Checking details", quoted: "Quote sent", accepted: "Agreed", working: "In progress", done: "Done" },
  roles: { HEAD: "Head", MANAGER: "Manager", OPERATOR: "Operator", TECHNICIAN: "Technician" },
  lost: { PRICE: "Price did not suit", COMPETITOR: "Chose another company", NO_ANSWER: "Does not answer", POSTPONED: "Put off", NOT_NEEDED: "No longer needed", AREA: "Outside our area", DUPLICATE: "Duplicate request", OTHER: "Another reason" },
  sources: { SITE: "Website", PHONE: "Phone", TELEGRAM: "Telegram", INSTAGRAM: "Instagram", REFERRAL: "Referral", REPEAT: "Regular customer", OFFICE: "Came to the office", OTHER: "Other" },
  kinds: { CALL: "Call", VISIT: "Visit", QUOTE: "Quote", MESSAGE: "Message", OTHER: "Other" },
  attention: { LATE: "Reply is late", TASK_LATE: "Step is overdue", NO_TASK: "No next step", STUCK: "Stuck" },
  high: "Urgent", som: "UZS", noName: "No name given", call: "Call", take: "Take it", open: "Open",
  left: "left", late: "late", units: { m: "min", h: "h", d: "d" },
  day: {
    present: "I am at work", away: "I am away", presentHint: "New requests come to you in turn.", awayHint: "No new requests are given to you.", until: "back", awayFor: "Until when?", awayToday: "Until tomorrow", awayWeek: "For a week", awayOpen: "I will switch it back",
    mine: "Mine", team: "Whole team", add: "New request", waiting: "Waiting for a first reply", tasks: "Today's steps", visits: "Today's visits", noTask: "No next step", stuck: "Stuck in one stage",
    waitingEmpty: "Every request has a reply.", tasksEmpty: "Nothing planned for today.", all: "See all", other: "Other queues", search: "Find a customer", searchHint: "Name, phone, email or number", find: "Search", none: "Nothing found.",
    noRole: "You have no CRM role yet, so new requests are not given to you automatically.", setRoles: "Set roles"
  },
  list: {
    board: "Board", list: "List", search: "Name, phone, city or number", who: "Responsible", anyone: "Anyone", mine: "Mine", free: "Nobody responsible", service: "Service", anyService: "All services", state: "State", states: { open: "Open", won: "Done", lost: "Lost", all: "All" },
    clear: "Clear", empty: "Empty", none: "No requests match.", move: "Move", lose: "Lost…", jump: "A request cannot jump to this stage.", shown: "shown", found: "requests", prev: "Previous", next: "Next", filters: "Filter"
  },
  lose: { title: "Why was it lost?", hint: "Only staff see the reason; it goes into the report.", note: "Note to the customer (optional, they see it)", reject: "Reject", cancelWork: "Cancel the work" },
  create: { title: "New request", name: "Customer's name", phone: "Phone", city: "City", place: "Address", about: "What does the customer need?", source: "Where it came from", amount: "Estimated sum (UZS)", give: "Who gets it", auto: "The next person in turn", me: "Me", submit: "Save the request" },
  one: {
    back: "Requests", next: "Next step", nextHint: "Every open request needs a next step, so no customer is forgotten.", plan: "Add a step", what: "What needs doing?", when: "When", whom: "Who does it", me: "Me", quick: { hour: "In an hour", tomorrow: "Tomorrow 10:00", three: "In 3 days" },
    done: "Done", result: "Result (optional)", finish: "Finish", doneTasks: "Finished steps", about: "What the customer asked", address: "Address", org: "Organisation", budget: "Budget", contact: "When to contact", map: "On the map",
    chat: "Open the conversation", customer: "Customer card", guest: "No account on the site", earlier: "earlier requests", stage: "Stage", status: "Exact status", change: "Change the status", note: "Note (the customer sees it)", closedLost: "Lost", reason: "Reason",
    team: "Who works on it", responsible: "Responsible", giveBack: "Return to the queue", technician: "Technician", noTechnician: "Not set", visit: "Visit time", setVisit: "Set", money: "Money", amount: "Expected sum (UZS)", quote: "Latest quote", project: "Project", toQuotes: "Go to quotes", source: "Source", priority: "Mark as urgent",
    firstReply: "First reply", due: "due", answered: "given", passes: "times passed to another person", history: "History", client: "Customer", system: "System", taken: "Nobody is responsible for this request yet. Take it before working on it.", badAmount: "Write the sum in digits only."
  },
  team: {
    period: "Period", days: "days", received: "Requests received", won: "Agreed", lostN: "Lost", rate: "Success rate", rateHint: "Agreed share of the decided requests", expected: "Expected income", expectedHint: "Open requests' sums by the chance of their stage", priced: "requests have a sum",
    people: "People", person: "Person", now: "Open now", late: "Overdue steps", reply: "Reply speed", inTime: "In time", income: "Agreed sum", freeN: "open requests have nobody responsible", show: "Show", funnel: "How far requests got", losses: "Why they were lost", sources: "Where they came from", noData: "No data for this period.", noReason: "No reason given", median: "median", presentNow: "At work", awayNow: "Away", min: "min"
  },
  set: {
    rolesTitle: "People and roles", rolesHint: "The role decides who sees what and who gets new requests. Someone without a role sees all requests as before, but is given none automatically.",
    noRole: "No role", admin: "administrator", noModule: "No access to “Requests”", giveModule: "Give access", noTelegram: "Telegram is not linked: no messages arrive", receives: "Gets new requests automatically", capacity: "At most at once (0 — no limit)", services: "Only these services (none — all)", regions: "Cities, separated by commas (empty — all)", details: "Load, services and cities",
    about: { HEAD: "Sees every request and the team's results, gives any request to anyone.", MANAGER: "Sees their own requests and those with nobody responsible. Agrees the price and leads the work to the end.", OPERATOR: "Answers calls, writes requests down, checks the details and hands them over. Does not see sums.", TECHNICIAN: "Sees only the jobs given to them: address, time, notes. Marks the work started and finished." },
    rulesTitle: "Handing out requests", auto: "Give new requests to people automatically", method: "Who gets them", turn: "In turn, evenly", load: "Whoever has the least work", sticky: "A returning customer goes to the same person", order: "Order: the customer's previous person first, then those who take this service and city, then the turn or the load. People who are away or full are skipped.",
    replyTitle: "Reply deadline", reply: "Working time for the first reply (minutes, 0 — none)", passes: "How many times an unanswered request passes to the next person", thenHead: "If there is still no reply, the head and the admins' group get a message.", hours: "Working hours", from: "from", to: "to", days: "Working days", dayNames: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], stuck: "Days after which a request counts as stuck", chances: "Chance at each stage, %", chancesHint: "The expected income is counted with these. Adjust them to your own experience."
  }
};

export const crmWords: Record<"uz" | "ru" | "en", Words> = { uz, ru, en };
export type CrmWords = Words;
