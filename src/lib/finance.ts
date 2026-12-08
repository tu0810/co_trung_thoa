import { ACTIVE_STATUSES, debtOf, orderTotal } from "./utils";

type O = {
  status: string; pricePerMam: number; mamCount: number; chargeTotal: number; deposit: number; paid: number; lockedCost: number | null;
  dishes: { dishId: string }[]; expenses: { amount: number }[]; shifts?: { amount: number }[];
};

/**
 * Tiền của một đơn.
 * - Đơn đã cọc / hoàn thành: doanh thu = giá × số mâm + phụ thu − giảm giá, giá vốn = giá đã chốt (chưa chốt thì ước tính theo giá mới nhất).
 * - Đơn hủy: doanh thu = số tiền khách đã trả mà mình giữ lại (cọc + thanh toán − hoàn trả), không có giá vốn hàng.
 * - Báo giá / mới: chưa tính gì.
 * Chi phí khác = chi phí phát sinh của đơn + tiền công thợ gắn với đơn.
 */
export function orderMoney(o: O, perMam: (dishIds: string[]) => number) {
  const active = ACTIVE_STATUSES.includes(o.status);
  const kept = o.status === "HUY" ? Math.max(0, o.deposit + o.paid) : 0;
  const revenue = active ? orderTotal(o) : kept;
  const cost = active ? o.lockedCost ?? Math.round(perMam(o.dishes.map((d) => d.dishId)) * o.mamCount) : 0;
  const other = o.expenses.reduce((s, e) => s + e.amount, 0) + (o.shifts ?? []).reduce((s, e) => s + e.amount, 0);
  return { revenue, cost, other, profit: revenue - cost - other, debt: debtOf(o), kept };
}

/** Các trạng thái có tiền thật (vào báo cáo doanh thu) */
export const MONEY_STATUSES = [...ACTIVE_STATUSES, "HUY"];
