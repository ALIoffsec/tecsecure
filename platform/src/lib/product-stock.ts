import { z } from "zod";

/** Stock states in the order staff see them on the switch. */
export const STOCK_STATUSES = ["IN_STOCK", "ON_REQUEST", "OUT_OF_STOCK", "UNKNOWN"] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const isStockStatus = (value: unknown): value is StockStatus => (STOCK_STATUSES as readonly unknown[]).includes(value);

/** One stock state for one or many products; repeated ids count once. */
export const stockUpdateSchema = z.object({
  ids: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,40}$/)).min(1).max(5000).transform((ids) => [...new Set(ids)]),
  stockStatus: z.enum(STOCK_STATUSES)
});
