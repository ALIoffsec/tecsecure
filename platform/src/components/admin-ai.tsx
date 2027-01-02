"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChatText } from "./chat-parts";
import { useSitePreferences } from "./site-preferences";
import { ToastMessage } from "./toast-provider";
import { AI_CHAT_MODES, AI_KNOWLEDGE_MAX, CONTENT_FIELDS, type AiSettings, type ContentTexts } from "@/lib/ai-rules";
import { formatDateTime, formatMinor } from "@/lib/format";
import { translateMessage } from "@/lib/server-messages";

const words = {
  uz: {
    key: "AI ulanishi (Google Gemini)", keySet: "Ulangan", keyNone: "Ulanmagan", keyHint: "Tekin kalit Google AI Studio’da olinadi: Google hisobingiz bilan kiring, “Create API key” tugmasini bosing va kalitni shu yerga qo‘ying. Kalit shifrlab saqlanadi va qayta ko‘rsatilmaydi.", open: "AI Studio’ni ochish", keyLabel: "API kalit", keyPlaceholder: "Kalitni shu yerga qo‘ying", keyReplace: "Almashtirish uchun yangi kalit", saveKey: "Kalitni saqlash", clearKey: "Kalitni o‘chirish", clearAsk: "AI kaliti o‘chirilsinmi? Yordamchilar to‘xtaydi.",
    test: "Sinab ko‘rish", testing: "Sinalmoqda…", testOk: "AI javobi:", privacy: "Tekin tarifda Google yuborilgan matnlarni o‘z xizmatlarini yaxshilashga ishlatadi. Shuning uchun mijozning telefoni, emaili va karta raqami yuborishdan oldin yashiriladi, ismi va buyurtmalari yuborilmaydi.",
    switches: "Yordamchilar", chat: "Chat sotuvchi", modes: { OFF: "O‘chiq", DRAFT: "Javob tayyorlaydi", AUTO: "O‘zi javob beradi" },
    modeHints: { OFF: "Chatga faqat xodimlar javob beradi.", DRAFT: "AI javob tayyorlaydi, xodim uni “Xabarlar” bo‘limida ko‘rib yuboradi. Mijozga o‘zi hech narsa yozmaydi.", AUTO: "Mehmon va mijozlarning hammasiga birinchi bo‘lib AI javob beradi, javob AI’niki ekani yoziladi. Hal qila olmasa, savdolashuv, shikoyat yoki buyurtma haqida bo‘lsa, operatorga yo‘naltiradi va xodimlarga xabar boradi. Operator yozgan suhbatga 12 soat aralashmaydi." },
    content: "Kontent sifati", contentOn: "Mahsulot matnlarini tayyorlab borsin", contentHint: "Matni yoki tarjimasi yo‘q mahsulotlarga matn yozadi, eng ko‘p ko‘rilganlaridan boshlab. Siz tasdiqlamaguncha saytga chiqmaydi.",
    model: "Kontent modeli", chatModel: "Chat modeli", chatLimit: "Chat: kuniga ko‘pi bilan", contentLimit: "Kontent: kuniga ko‘pi bilan", save: "Saqlash", saved: "Saqlandi.", today: (c: number, p: number) => `Bugun: chat ${c}, kontent ${p} ta so‘rov.`, last: "Oxirgi so‘rov", ok: "muvaffaqiyatli", bad: "xato",
    learn: "AI nimalarni bilishi kerak", learnHint: "Saytdagi mahsulotlar, xizmatlar, narxlar, yetkazish, to‘lov, chegirma va ta’lim ma’lumotini AI o‘zi oladi. Saytda yo‘q narsalarni shu yerga oddiy so‘z bilan yozing: ish vaqti, kafolat muddati, qaytarish sharti, o‘rnatish narxi, qaysi tumanlarga borasiz. Bu matnni AI mijozlarga aytishi mumkin, maxfiy ma’lumot yozmang.", learnPlaceholder: "Masalan: Ish vaqti dushanba–shanba 9:00–18:00. …", saveLearn: "Bilimni saqlash",
    tryTitle: "AI bilan suhbatni sinash", tryHint: "Mijoz kabi savol yozing. AI mijozga beradigan javobni ko‘rasiz, hech kimga yuborilmaydi.", tryLabel: "Savol", tryPlaceholder: "Do‘konimga 4 ta kamera kerak, qancha bo‘ladi?", trySend: "So‘rash", trying: "AI o‘ylayapti…", tryReset: "Yangi suhbat", you: "Mijoz", ai: "AI yordamchi", tryHandoff: "Bu savol operatorga yo‘naltiriladi.", tryHeld: "Bu javob mijozga bormaydi, operator tekshiradi:", problems: { empty: "javob bo‘sh", link: "begona havola bor", number: "ma’lumotlarda yo‘q raqam bor", promise: "ma’lumotlarda yo‘q va’da bor" } as Record<string, string>,
    report: "Katalog holati", total: "Mahsulot", thin: "Matni juda qisqa", noRussian: "Ruscha matni yo‘q", noEnglish: "Inglizcha matni yo‘q", noPrice: "Narxi yo‘q", noPhoto: "Rasmi yo‘q", odd: "Shubhali past narxlar",
    drafts: "Tasdiqlash kutayotgan matnlar", none: "Hozircha tayyor matn yo‘q.", count: (n: number, done: number) => `Kutmoqda: ${n}. Qo‘llangan: ${done}.`, prepare: "Bittasini hozir tayyorlash", preparing: "Tayyorlanmoqda…", allDone: "Barcha mahsulotlar tayyorlangan.", approve: "Tasdiqlash", reject: "Rad etish", approveAll: (n: number) => `Ogohlantirishsiz ${n} tasini tasdiqlash`, approveAsk: (n: number) => `${n} ta mahsulot matni saytga chiqadi. Tasdiqlaysizmi?`, applied: (n: number) => `${n} ta mahsulot yangilandi.`,
    warn: "Asl ma’lumotda yo‘q raqamlar, tekshiring:", was: "Hozirgi matn", fields: { uz: "O‘zbekcha matn", ruName: "Ruscha nom", ruDescription: "Ruscha matn", enName: "Inglizcha nom", enDescription: "Inglizcha matn" }, failed: "Bajarilmadi. Qayta urinib ko‘ring."
  },
  ru: {
    key: "Подключение AI (Google Gemini)", keySet: "Подключено", keyNone: "Не подключено", keyHint: "Бесплатный ключ выдаёт Google AI Studio: войдите с аккаунтом Google, нажмите «Create API key» и вставьте ключ сюда. Ключ хранится зашифрованным и больше не показывается.", open: "Открыть AI Studio", keyLabel: "API-ключ", keyPlaceholder: "Вставьте ключ", keyReplace: "Новый ключ для замены", saveKey: "Сохранить ключ", clearKey: "Удалить ключ", clearAsk: "Удалить ключ AI? Помощники остановятся.",
    test: "Проверить", testing: "Проверка…", testOk: "Ответ AI:", privacy: "На бесплатном тарифе Google использует отправленные тексты для улучшения своих сервисов. Поэтому телефон, email и номер карты клиента скрываются перед отправкой, а имя и заказы не отправляются.",
    switches: "Помощники", chat: "Продавец в чате", modes: { OFF: "Выключен", DRAFT: "Готовит ответ", AUTO: "Отвечает сам" },
    modeHints: { OFF: "В чате отвечают только сотрудники.", DRAFT: "AI готовит ответ, сотрудник проверяет и отправляет его в разделе «Сообщения». Сам клиенту ничего не пишет.", AUTO: "Первым отвечает всем, гостям и клиентам, ответ помечен как AI. Если не может решить вопрос или речь о торге, жалобе или заказе, передаёт оператору, и сотрудники получают уведомление. В диалог, где пишет оператор, не вмешивается 12 часов." },
    content: "Качество контента", contentOn: "Готовить тексты товаров", contentHint: "Пишет тексты для товаров без описания или перевода, начиная с самых просматриваемых. Без вашего одобрения на сайт не попадает.",
    model: "Модель для текстов", chatModel: "Модель для чата", chatLimit: "Чат: не больше в день", contentLimit: "Контент: не больше в день", save: "Сохранить", saved: "Сохранено.", today: (c: number, p: number) => `Сегодня запросов: чат ${c}, контент ${p}.`, last: "Последний запрос", ok: "успешно", bad: "ошибка",
    learn: "Что должен знать AI", learnHint: "Товары, услуги, цены, доставку, оплату, скидку и обучение AI берёт с сайта сам. Здесь напишите простыми словами то, чего на сайте нет: часы работы, срок гарантии, условия возврата, цену установки, районы выезда. AI может сказать это клиентам, не пишите секретное.", learnPlaceholder: "Например: Работаем понедельник–суббота 9:00–18:00. …", saveLearn: "Сохранить знания",
    tryTitle: "Проверить разговор с AI", tryHint: "Напишите вопрос как клиент. Вы увидите ответ, который получил бы клиент; никому он не отправляется.", tryLabel: "Вопрос", tryPlaceholder: "Нужны 4 камеры в магазин, сколько будет стоить?", trySend: "Спросить", trying: "AI думает…", tryReset: "Новый разговор", you: "Клиент", ai: "AI-помощник", tryHandoff: "Этот вопрос передаётся оператору.", tryHeld: "Этот ответ клиенту не уйдёт, его проверит оператор:", problems: { empty: "пустой ответ", link: "есть посторонняя ссылка", number: "есть число, которого нет в данных", promise: "есть обещание, которого нет в данных" } as Record<string, string>,
    report: "Состояние каталога", total: "Товаров", thin: "Слишком короткий текст", noRussian: "Нет русского текста", noEnglish: "Нет английского текста", noPrice: "Нет цены", noPhoto: "Нет фото", odd: "Подозрительно низкие цены",
    drafts: "Тексты на одобрение", none: "Готовых текстов пока нет.", count: (n: number, done: number) => `Ожидают: ${n}. Применено: ${done}.`, prepare: "Подготовить один сейчас", preparing: "Готовится…", allDone: "Все товары подготовлены.", approve: "Одобрить", reject: "Отклонить", approveAll: (n: number) => `Одобрить без замечаний: ${n}`, approveAsk: (n: number) => `Тексты ${n} товаров появятся на сайте. Подтверждаете?`, applied: (n: number) => `Обновлено товаров: ${n}.`,
    warn: "Чисел нет в исходных данных, проверьте:", was: "Текущий текст", fields: { uz: "Узбекский текст", ruName: "Русское название", ruDescription: "Русский текст", enName: "Английское название", enDescription: "Английский текст" }, failed: "Не выполнено. Попробуйте ещё раз."
  },
  en: {
    key: "AI connection (Google Gemini)", keySet: "Connected", keyNone: "Not connected", keyHint: "Google AI Studio gives a free key: sign in with your Google account, press “Create API key” and paste the key here. It is stored encrypted and never shown again.", open: "Open AI Studio", keyLabel: "API key", keyPlaceholder: "Paste the key", keyReplace: "New key to replace it", saveKey: "Save key", clearKey: "Remove key", clearAsk: "Remove the AI key? The helpers will stop.",
    test: "Test", testing: "Testing…", testOk: "AI answered:", privacy: "On the free plan Google uses the texts it receives to improve its services. A customer’s phone, email and card number are therefore hidden before sending, and names and orders are not sent.",
    switches: "Helpers", chat: "Chat assistant", modes: { OFF: "Off", DRAFT: "Prepares replies", AUTO: "Replies itself" },
    modeHints: { OFF: "Only staff answer the chat.", DRAFT: "AI prepares a reply; staff check and send it in Messages. It never writes to the customer itself.", AUTO: "Answers everyone first, guests and customers, marked as AI. What it cannot settle, and bargaining, complaints or orders, goes to a person and staff are notified. It stays out of a conversation for 12 hours after staff write." },
    content: "Content quality", contentOn: "Keep preparing product texts", contentHint: "Writes texts for products without a description or translation, most viewed first. Nothing reaches the site until you approve it.",
    model: "Model for texts", chatModel: "Model for chat", chatLimit: "Chat: at most per day", contentLimit: "Content: at most per day", save: "Save", saved: "Saved.", today: (c: number, p: number) => `Requests today: chat ${c}, content ${p}.`, last: "Last request", ok: "succeeded", bad: "failed",
    learn: "What the AI should know", learnHint: "The AI takes products, services, prices, delivery, payment, the discount and courses from the site itself. Write here in plain words what the site does not say: opening hours, warranty period, return terms, installation price, districts you visit. The AI may tell this to customers, so write nothing confidential.", learnPlaceholder: "For example: Open Monday–Saturday 9:00–18:00. …", saveLearn: "Save knowledge",
    tryTitle: "Try a conversation with the AI", tryHint: "Write a question as a customer would. You see the answer a customer would get; nothing is sent to anyone.", tryLabel: "Question", tryPlaceholder: "I need 4 cameras for my shop, how much is it?", trySend: "Ask", trying: "The AI is thinking…", tryReset: "New conversation", you: "Customer", ai: "AI helper", tryHandoff: "This question is passed to a person.", tryHeld: "This answer would not reach the customer, staff would check it:", problems: { empty: "the answer is empty", link: "it has an outside link", number: "it has a number not in the facts", promise: "it has a promise not in the facts" } as Record<string, string>,
    report: "Catalogue state", total: "Products", thin: "Text too short", noRussian: "No Russian text", noEnglish: "No English text", noPrice: "No price", noPhoto: "No photo", odd: "Suspiciously low prices",
    drafts: "Texts waiting for approval", none: "No texts are ready yet.", count: (n: number, done: number) => `Waiting: ${n}. Applied: ${done}.`, prepare: "Prepare one now", preparing: "Preparing…", allDone: "Every product has been prepared.", approve: "Approve", reject: "Reject", approveAll: (n: number) => `Approve ${n} without warnings`, approveAsk: (n: number) => `The texts of ${n} products will appear on the site. Continue?`, applied: (n: number) => `${n} products updated.`,
    warn: "Numbers not found in the source, please check:", was: "Current text", fields: { uz: "Uzbek text", ruName: "Russian name", ruDescription: "Russian text", enName: "English name", enDescription: "English text" }, failed: "That did not work. Please try again."
  }
} as const;

type Draft = { id: string; productId: string; name: string; slug: string; texts: ContentTexts; before: ContentTexts; warnings: string[] };
type Report = { total: number; thin: number; noRussian: number; noEnglish: number; noPrice: number; noPhoto: number; odd: { id: string; name: string; slug: string; priceMinor: number; currency: string }[] };
type Props = {
  settings: AiSettings; knowledge: string; hasKey: boolean; today: { chat: number; content: number };
  lastRun: { agent: string; status: string; model: string; error: string | null; createdAt: Date | string } | null;
  report: Report; waiting: number; applied: number; drafts: Draft[];
};

/** Key, switches and limits of the AI helpers, the state of the catalogue, and the texts waiting for approval. */
export function AdminAi({ settings, knowledge, hasKey, today, lastRun, report, waiting, applied, drafts }: Props) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState(settings.chat);
  const [models, setModels] = useState<string[]>([]);
  const [reply, setReply] = useState("");
  const [trial, setTrial] = useState<{ ai: boolean; body: string; handoff?: boolean; problem?: string | null }[]>([]);

  async function call(name: string, path: string, method: "POST" | "PATCH", body?: unknown): Promise<Record<string, unknown> | null> {
    setBusy(name); setError(""); setNotice("");
    const response = await fetch(`/api/admin/ai/${path}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) }).catch(() => null);
    const data = await response?.json().catch(() => ({})) as Record<string, unknown> ?? {};
    setBusy("");
    if (Array.isArray(data.models)) setModels(data.models.filter((item): item is string => typeof item === "string"));
    if (!response?.ok) {
      const text = typeof data.error === "string" ? translateMessage(data.error, locale) : w.failed;
      setError(typeof data.detail === "string" && data.detail ? `${text} (${data.detail})` : text);
      router.refresh();
      return null;
    }
    router.refresh();
    return data;
  }

  const clean = drafts.filter(draft => draft.warnings.length === 0);
  const facts: [string, number][] = [[w.total, report.total], [w.thin, report.thin], [w.noRussian, report.noRussian], [w.noEnglish, report.noEnglish], [w.noPrice, report.noPrice], [w.noPhoto, report.noPhoto]];

  return <div className="container page-shell admin-orders admin-ai">
    <ToastMessage message={error} variant="error" />
    <ToastMessage message={notice} variant="success" />

    <section className="panel-card">
      <h2>{w.key} <span className={`order-status${hasKey ? " is-done" : ""}`}>{hasKey ? w.keySet : w.keyNone}</span></h2>
      <p className="small">{w.keyHint} <a className="text-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">{w.open}</a></p>
      <form className="form" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        if (await call("key", "settings", "PATCH", { apiKey: String(new FormData(form).get("apiKey") ?? "").trim() })) { form.reset(); setNotice(w.saved); }
      }}>
        <div className="field"><label htmlFor="ai-key">{w.keyLabel}</label><input id="ai-key" name="apiKey" type="password" autoComplete="new-password" required minLength={20} maxLength={512} placeholder={hasKey ? w.keyReplace : w.keyPlaceholder} /></div>
        <div className="hero-actions">
          <button className="button" disabled={Boolean(busy)}>{w.saveKey}</button>
          {hasKey && <button type="button" className="button secondary" disabled={Boolean(busy)} onClick={async () => { setReply(""); const data = await call("test", "test", "POST"); if (data) setReply(String(data.reply ?? "")); }}>{busy === "test" ? w.testing : w.test}</button>}
          {hasKey && <button type="button" className="button ghost" disabled={Boolean(busy)} onClick={() => { if (window.confirm(w.clearAsk)) void call("clear", "settings", "PATCH", { clearKey: true }); }}>{w.clearKey}</button>}
        </div>
      </form>
      {reply && <p className="notice" role="status"><strong>{w.testOk}</strong> {reply}</p>}
      <p className="small muted">{w.privacy}</p>
    </section>

    <section className="panel-card">
      <h2>{w.switches}</h2>
      <form className="form" onSubmit={async event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const next = { chat: mode, content: data.get("content") === "on", model: String(data.get("model") ?? "").trim(), chatModel: String(data.get("chatModel") ?? "").trim(), chatPerDay: Number(data.get("chatPerDay")), contentPerDay: Number(data.get("contentPerDay")) };
        if (await call("settings", "settings", "PATCH", { settings: next })) setNotice(w.saved);
      }}>
        <fieldset className="admin-ai-modes">
          <legend>{w.chat}</legend>
          {AI_CHAT_MODES.map(value => <label key={value} className={mode === value ? "is-active" : ""}>
            <input type="radio" name="chat" value={value} checked={mode === value} onChange={() => setMode(value)} />
            <span><strong>{w.modes[value]}</strong><small>{w.modeHints[value]}</small></span>
          </label>)}
        </fieldset>
        <fieldset className="admin-ai-modes">
          <legend>{w.content}</legend>
          <label><input type="checkbox" name="content" defaultChecked={settings.content} /><span><strong>{w.contentOn}</strong><small>{w.contentHint}</small></span></label>
        </fieldset>
        <div className="form-row">
          <div className="field"><label htmlFor="ai-chat-model">{w.chatModel}</label>
            <input id="ai-chat-model" name="chatModel" list="ai-models" defaultValue={settings.chatModel} required maxLength={61} autoComplete="off" spellCheck={false} /></div>
          <div className="field"><label htmlFor="ai-model">{w.model}</label>
            <input id="ai-model" name="model" list="ai-models" defaultValue={settings.model} required maxLength={61} autoComplete="off" spellCheck={false} />
            <datalist id="ai-models">{models.map(model => <option key={model} value={model} />)}</datalist></div>
          <div className="field"><label htmlFor="ai-chat-limit">{w.chatLimit}</label><input id="ai-chat-limit" name="chatPerDay" type="number" min={1} max={5000} defaultValue={settings.chatPerDay} required /></div>
          <div className="field"><label htmlFor="ai-content-limit">{w.contentLimit}</label><input id="ai-content-limit" name="contentPerDay" type="number" min={1} max={2000} defaultValue={settings.contentPerDay} required /></div>
        </div>
        <div className="hero-actions"><button className="button" disabled={Boolean(busy)}>{w.save}</button></div>
      </form>
      <p className="small muted">{w.today(today.chat, today.content)}{lastRun ? ` ${w.last}: ${formatDateTime(lastRun.createdAt)}, ${lastRun.model}, ${lastRun.status === "OK" ? w.ok : w.bad}.` : ""}</p>
      {lastRun?.error && <p className="small admin-ai-error">{lastRun.error}</p>}
    </section>

    <section className="panel-card">
      <h2>{w.learn}</h2>
      <p className="small">{w.learnHint}</p>
      <form className="form" onSubmit={async event => {
        event.preventDefault();
        if (await call("knowledge", "settings", "PATCH", { knowledge: String(new FormData(event.currentTarget).get("knowledge") ?? "") })) setNotice(w.saved);
      }}>
        <div className="field"><label htmlFor="ai-knowledge" className="sr-only">{w.learn}</label><textarea id="ai-knowledge" name="knowledge" rows={8} maxLength={AI_KNOWLEDGE_MAX} defaultValue={knowledge} placeholder={w.learnPlaceholder} /></div>
        <div className="hero-actions"><button className="button" disabled={Boolean(busy)}>{w.saveLearn}</button></div>
      </form>
    </section>

    <section className="panel-card">
      <h2>{w.tryTitle}</h2>
      <p className="small">{w.tryHint}</p>
      {trial.length > 0 && <ol className="admin-ai-trial" aria-live="polite">{trial.map((line, index) => <li key={index} className={line.ai ? "is-ai" : ""}>
        <strong className="small">{line.ai ? w.ai : w.you}</strong>
        {line.problem && <small className="admin-ai-error">{w.tryHeld} {w.problems[line.problem]}</small>}
        {line.ai ? <ChatText body={line.body} /> : <p>{line.body}</p>}
        {line.handoff && <small className="muted">{w.tryHandoff}</small>}
      </li>)}</ol>}
      <form className="form" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const question = String(new FormData(form).get("question") ?? "").trim();
        if (!question) return;
        const lines = [...trial, { ai: false, body: question }];
        setTrial(lines);
        form.reset();
        const data = await call("try", "try", "POST", { lines: lines.slice(-11).map(line => ({ ai: line.ai, body: line.body })) });
        const answer = data?.answer as { reply?: unknown; handoff?: unknown; problem?: unknown } | undefined;
        // A question that got no answer leaves the conversation, or the next one would be read together with it.
        if (!answer) { setTrial(trial); return; }
        setTrial([...lines, { ai: true, body: String(answer.reply ?? "") || "…", handoff: answer.handoff === true, problem: typeof answer.problem === "string" ? answer.problem : null }]);
      }}>
        <div className="field"><label htmlFor="ai-question">{w.tryLabel}</label><input id="ai-question" name="question" required maxLength={1000} autoComplete="off" placeholder={w.tryPlaceholder} /></div>
        <div className="hero-actions">
          <button className="button" disabled={Boolean(busy) || !hasKey}>{busy === "try" ? w.trying : w.trySend}</button>
          {trial.length > 0 && <button type="button" className="button ghost" disabled={Boolean(busy)} onClick={() => setTrial([])}>{w.tryReset}</button>}
        </div>
      </form>
    </section>

    <section className="panel-card">
      <h2>{w.report}</h2>
      <dl className="admin-ai-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {report.odd.length > 0 && <details><summary>{w.odd}: {report.odd.length}</summary>
        <ul className="list">{report.odd.map(item => <li className="list-row" key={item.id}><Link className="text-link" href={`/products/${item.slug}`} target="_blank">{item.name}</Link><span>{formatMinor(item.priceMinor, item.currency, locale)}</span></li>)}</ul></details>}
    </section>

    <section className="panel-card">
      <h2>{w.drafts}</h2>
      <p className="small muted">{w.count(waiting, applied)}</p>
      <div className="hero-actions">
        <button type="button" className="button secondary" disabled={Boolean(busy) || !hasKey} onClick={async () => { const data = await call("prepare", "prepare", "POST"); if (data && data.prepared === false) setNotice(w.allDone); }}>{busy === "prepare" ? w.preparing : w.prepare}</button>
        {clean.length > 1 && <button type="button" className="button" disabled={Boolean(busy)} onClick={async () => {
          if (!window.confirm(w.approveAsk(clean.length))) return;
          const data = await call("many", "drafts", "POST", { action: "applyMany", ids: clean.map(draft => draft.id) });
          if (data) setNotice(w.applied(Number(data.applied ?? 0)));
        }}>{w.approveAll(clean.length)}</button>}
      </div>
      {drafts.length === 0 ? <p className="muted">{w.none}</p> : <ul className="admin-ai-drafts">{drafts.map(draft => {
        const fields = CONTENT_FIELDS.filter(field => draft.texts[field]);
        return <li key={draft.id}><form className="form" onSubmit={async event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const texts = Object.fromEntries(fields.map(field => [field, String(data.get(field) ?? "").trim() || null]));
          const done = await call(draft.id, "drafts", "POST", { action: "apply", id: draft.id, texts });
          if (done) setNotice(w.applied(1));
        }}>
          <h3><Link className="text-link" href={`/products/${draft.slug}`} target="_blank">{draft.name}</Link></h3>
          {draft.warnings.length > 0 && <p className="small admin-ai-error"><strong>{w.warn}</strong> {draft.warnings.join(", ")}</p>}
          <details><summary className="small">{w.was}</summary><p className="small muted">{draft.before.uz}</p></details>
          {fields.map(field => <div className="field" key={field}><label htmlFor={`${draft.id}-${field}`}>{w.fields[field]}</label>
            {field.endsWith("Name") ? <input id={`${draft.id}-${field}`} name={field} defaultValue={draft.texts[field] ?? ""} maxLength={200} /> : <textarea id={`${draft.id}-${field}`} name={field} rows={4} defaultValue={draft.texts[field] ?? ""} maxLength={2000} />}</div>)}
          <div className="hero-actions">
            <button className="button small" disabled={Boolean(busy)}>{w.approve}</button>
            <button type="button" className="button ghost small" disabled={Boolean(busy)} onClick={() => void call(draft.id, "drafts", "POST", { action: "reject", id: draft.id })}>{w.reject}</button>
          </div>
        </form></li>;
      })}</ul>}
    </section>
  </div>;
}
