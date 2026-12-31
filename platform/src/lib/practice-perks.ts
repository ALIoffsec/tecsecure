export const labDiscountPercent: Record<string, number> = { basic: 0, standard: 25, expert: 100 };
export const examDiscountPercent: Record<string, number> = { basic: 0, standard: 0, expert: 50 };

function discounted(price: number, percent: number) {
  return Math.max(0, Math.ceil(price * (100 - percent) / 100));
}

export const labPriceFor = (planKey: string | null, priceTec: number) => discounted(priceTec, labDiscountPercent[planKey ?? ""] ?? 0);
export const examPriceFor = (planKey: string | null, feeTec: number) => discounted(feeTec, examDiscountPercent[planKey ?? ""] ?? 0);

/** An exam ticket bought without finishing the modules and labs costs this much of the ticket of someone who studied here. */
export const SOLO_TICKET_PERCENT = 150;
/** The dearer ticket: always at least one TEC more than the normal one; a free exam stays free. */
export const soloTicketTec = (priceTec: number) => priceTec > 0 ? Math.max(priceTec + 1, Math.ceil(priceTec * SOLO_TICKET_PERCENT / 100)) : 0;
