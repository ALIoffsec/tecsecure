"use client";

import { useSitePreferences } from "@/components/site-preferences";
import { formatMinor } from "@/lib/format";

export type MergeSummaryData = {
  keep: { id: string; name: string }; drop: { id: string; name: string };
  moved: Record<string, number>; walletMinor: number; tec: number; subscription: "keep" | "drop" | "none"; links: string[];
};

type Words = { stays: string; closes: string; moves: string; nothing: string; money: string; tec: string; subscription: string; links: string; tables: Record<string, string>; linkNames: Record<string, string>; previewNote: string };

const words: Record<"uz" | "ru" | "en", Words> = {
  uz: {
    stays: "Qoladigan hisob", closes: "Yopiladigan hisob", moves: "Ko‘chadi", nothing: "Ko‘chadigan yozuv yo‘q", money: "Hamyon puli", tec: "TEC", subscription: "O‘quv obunasi ikkinchi hisobdan o‘tadi", links: "Kirish usullari o‘tadi",
    previewNote: "Bu faqat oldindan ko‘rish: hech narsa saqlanmadi.",
    tables: { Order: "Buyurtmalar", ServiceRequest: "Arizalar", Project: "Loyihalar", PortalConversation: "Suhbatlar", Notification: "Bildirishnomalar", PushSubscription: "Push obunalari", Payment: "To‘lovlar", ProductQuestion: "Mahsulot savollari", ProductReview: "Sharhlar", OrganizationMember: "Tashkilotlar", OAuthAccount: "OAuth kirishlari", LearningPurchase: "O‘quv xaridlari", LearningProgress: "Dars progressi", LearningModuleCompletion: "Yakunlangan kurslar", LearningLabTask: "Lab vazifalari", LearningLabCompletion: "Yakunlangan lablar", LearningExamAttempt: "Imtihon urinishlari", LearningRoleExamAttempt: "Amaliy imtihonlar", LearningCertificate: "Sertifikatlar" },
    linkNames: { telegram: "Telegram", phone: "telefon" }
  },
  ru: {
    stays: "Остаётся аккаунт", closes: "Закрывается аккаунт", moves: "Переносится", nothing: "Переносить нечего", money: "Деньги кошелька", tec: "TEC", subscription: "Подписка на обучение переходит из второго аккаунта", links: "Переходят способы входа",
    previewNote: "Это только предпросмотр: ничего не сохранено.",
    tables: { Order: "Заказы", ServiceRequest: "Заявки", Project: "Проекты", PortalConversation: "Переписки", Notification: "Уведомления", PushSubscription: "Push-подписки", Payment: "Платежи", ProductQuestion: "Вопросы о товарах", ProductReview: "Отзывы", OrganizationMember: "Организации", OAuthAccount: "OAuth-входы", LearningPurchase: "Покупки обучения", LearningProgress: "Прогресс уроков", LearningModuleCompletion: "Пройденные курсы", LearningLabTask: "Задачи лабораторий", LearningLabCompletion: "Пройденные лаборатории", LearningExamAttempt: "Попытки экзаменов", LearningRoleExamAttempt: "Практические экзамены", LearningCertificate: "Сертификаты" },
    linkNames: { telegram: "Telegram", phone: "телефон" }
  },
  en: {
    stays: "Account that stays", closes: "Account that closes", moves: "Moves over", nothing: "Nothing to move", money: "Wallet money", tec: "TEC", subscription: "The learning subscription comes from the second account", links: "Sign-in methods move over",
    previewNote: "This is only a preview: nothing was saved.",
    tables: { Order: "Orders", ServiceRequest: "Requests", Project: "Projects", PortalConversation: "Conversations", Notification: "Notifications", PushSubscription: "Push subscriptions", Payment: "Payments", ProductQuestion: "Product questions", ProductReview: "Reviews", OrganizationMember: "Organisations", OAuthAccount: "OAuth logins", LearningPurchase: "Learning purchases", LearningProgress: "Lesson progress", LearningModuleCompletion: "Finished courses", LearningLabTask: "Lab tasks", LearningLabCompletion: "Finished labs", LearningExamAttempt: "Exam attempts", LearningRoleExamAttempt: "Practical exams", LearningCertificate: "Certificates" },
    linkNames: { telegram: "Telegram", phone: "phone" }
  }
};

/** What a merge would do, from the rolled-back dry run: which account stays, rows per table, money and TEC. */
export function MergeSummaryView({ summary }: { summary: MergeSummaryData }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const rows = Object.entries(summary.moved).filter(([, count]) => count > 0);
  return <div className="merge-preview">
    <ul className="cab-group">
      <li><div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.stays}</strong><small>{summary.keep.name}</small></span></div></li>
      <li><div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.closes}</strong><small>{summary.drop.name}</small></span></div></li>
      <li><div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.moves}</strong>
        <small>{rows.length ? rows.map(([table, count]) => `${w.tables[table] ?? table}: ${count}`).join(" · ") : w.nothing}</small></span></div></li>
      {summary.walletMinor > 0 && <li><div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.money}</strong><small>{formatMinor(summary.walletMinor, "UZS", locale)}</small></span></div></li>}
      {summary.tec > 0 && <li><div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.tec}</strong><small>{summary.tec}</small></span></div></li>}
      {summary.subscription === "drop" && <li><div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.subscription}</strong></span></div></li>}
      {summary.links.length > 0 && <li><div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.links}</strong><small>{summary.links.map(link => w.linkNames[link] ?? link).join(", ")}</small></span></div></li>}
    </ul>
    <p className="small muted">{w.previewNote}</p>
  </div>;
}

export const previewWords = {
  uz: { preview: "Oldindan ko‘rish", previewing: "Hisoblanmoqda…" },
  ru: { preview: "Предпросмотр", previewing: "Считаем…" },
  en: { preview: "Preview", previewing: "Working it out…" }
} as const;
