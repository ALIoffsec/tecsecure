import type { IconName } from "@/components/ui-icon";

type Locale = "uz" | "ru" | "en";
type Aside = { back: string; join: string; staff: string; points: { icon: IconName; title: string; text: string }[] };

/** The side panel of the sign-in and registration page: what one account gives. */
export const authAside: Record<Locale, Aside> = {
  uz: {
    back: "Qaytganingizdan xursandmiz", join: "Bitta hisob, hammasi bir joyda", staff: "Jamoa uchun xizmatlar, loyihalar va boshqaruv vositalari.",
    points: [
      { icon: "truck", title: "Buyurtmalar", text: "Mahsulot va xizmatlar holati, yetkazish vaqti" },
      { icon: "book", title: "Ta’lim", text: "Boshlagan darslaringiz, imtihon va sertifikatlar" },
      { icon: "wallet", title: "Hamyon", text: "So‘m va TEC balansi, to‘lovlar tarixi" }
    ]
  },
  ru: {
    back: "Рады видеть вас снова", join: "Один аккаунт, всё в одном месте", staff: "Услуги, проекты и инструменты управления для команды.",
    points: [
      { icon: "truck", title: "Заказы", text: "Статус товаров и услуг, время доставки" },
      { icon: "book", title: "Обучение", text: "Начатые уроки, экзамены и сертификаты" },
      { icon: "wallet", title: "Кошелёк", text: "Баланс в сумах и TEC, история платежей" }
    ]
  },
  en: {
    back: "Good to see you again", join: "One account, everything in one place", staff: "Services, projects and management tools for the team.",
    points: [
      { icon: "truck", title: "Orders", text: "Product and service status, delivery time" },
      { icon: "book", title: "Learning", text: "Lessons you started, exams and certificates" },
      { icon: "wallet", title: "Wallet", text: "So‘m and TEC balance, payment history" }
    ]
  }
};

const returnNotes: Record<"cart" | "learning" | "store", Record<Locale, string>> = {
  cart: { uz: "Savatingiz saqlangan. Kirgach, buyurtmani davom ettirasiz.", ru: "Корзина сохранена. После входа вы продолжите заказ.", en: "Your cart is saved. After signing in you continue the order." },
  learning: { uz: "Kirgach, o‘qiyotgan joyingizga qaytasiz.", ru: "После входа вы вернётесь туда, где учились.", en: "After signing in you return to where you were learning." },
  store: { uz: "Kirgach, TEC sotib olishni davom ettirasiz.", ru: "После входа вы продолжите покупку TEC.", en: "After signing in you continue buying TEC." }
};

/** Someone sent here from the cart, a lesson or the TEC store is told that they will be taken back there. */
export function authReturnNote(next: string | undefined, locale: Locale): string | null {
  const section = next?.split(/[/?#]/)[1];
  return section === "cart" || section === "learning" || section === "store" ? returnNotes[section][locale] : null;
}
