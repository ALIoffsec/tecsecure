type Locale = "uz" | "ru" | "en";
type Aside = { back: string; backText: string; join: string; joinText: string; staff: string };

/** The side panel of the sign-in and registration page: a greeting and what one account opens. */
export const authAside: Record<Locale, Aside> = {
  uz: {
    back: "Qaytganingizdan xursandmiz", backText: "Do‘kon, xizmatlar va ta’lim bitta hisobda. Qolgan joyingizdan davom etasiz.",
    join: "Bitta hisob, hammasi bir joyda", joinText: "Do‘kondan xarid, xizmatga buyurtma va darslar uchun bitta kirish yetadi.",
    staff: "Jamoa uchun xizmatlar, loyihalar va boshqaruv vositalari."
  },
  ru: {
    back: "Рады видеть вас снова", backText: "Магазин, услуги и обучение в одном аккаунте. Продолжите с того места, где остановились.",
    join: "Один аккаунт, всё в одном месте", joinText: "Одного входа хватает для покупок, заказа услуг и уроков.",
    staff: "Услуги, проекты и инструменты управления для команды."
  },
  en: {
    back: "Good to see you again", backText: "Shop, services and learning in one account. Continue where you left off.",
    join: "One account, everything in one place", joinText: "One sign-in covers shopping, ordering services and lessons.",
    staff: "Services, projects and management tools for the team."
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
