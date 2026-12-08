import { prisma } from "./prisma";
import { toDay } from "./utils";

/**
 * Tính lại giá ngày của các nguyên liệu từ phiếu nhập trong ngày đó (bình quân theo số lượng).
 * Ngày có phiếu nhập: giá nhập thắng giá tay. Hết phiếu nhập: xóa giá loại NHAP, giá tay vẫn giữ.
 */
export async function syncDayPrices(pairs: { ingredientId: string; date: Date }[]) {
  const seen = new Set<string>();
  for (const { ingredientId, date } of pairs) {
    const key = ingredientId + date.toISOString();
    if (seen.has(key)) continue;
    seen.add(key);
    const lines = await prisma.purchaseLine.findMany({ where: { ingredientId, purchase: { date } } });
    const qty = lines.reduce((s, l) => s + l.quantity, 0);
    const where = { ingredientId_date: { ingredientId, date } };
    if (qty > 0) {
      const price = Math.round(lines.reduce((s, l) => s + l.amount, 0) / qty);
      await prisma.ingredientPrice.upsert({ where, create: { ingredientId, date, price, source: "NHAP" }, update: { price, source: "NHAP" } });
    } else {
      await prisma.ingredientPrice.deleteMany({ where: { ingredientId, date, source: "NHAP" } });
    }
  }
}

export type Balance = { opening: number; bought: number; paid: number; closing: number };

/**
 * Công nợ từng nhà cung cấp trong khoảng [from, to] (to = null: đến nay).
 * Nợ đầu kỳ = nợ cũ + mọi phiếu trước kỳ − mọi khoản trả trước kỳ (kể cả trả ngay trên phiếu).
 * Số âm nghĩa là đã trả dư / trả trước.
 */
export async function supplierBalances(from: Date | null, to: Date | null) {
  const [suppliers, purchases, payments] = await Promise.all([
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.purchase.findMany({ where: { supplierId: { not: null }, ...(to ? { date: { lte: to } } : {}) }, select: { supplierId: true, date: true, total: true, paidNow: true } }),
    prisma.supplierPayment.findMany({ where: to ? { date: { lte: to } } : undefined, select: { supplierId: true, date: true, amount: true } }),
  ]);
  const map = new Map<string, Balance>(suppliers.map((s) => [s.id, { opening: s.openingDebt, bought: 0, paid: 0, closing: 0 }]));
  const before = (d: Date) => from != null && d < from;
  for (const p of purchases) {
    const b = map.get(p.supplierId!)!;
    if (before(p.date)) b.opening += p.total - p.paidNow;
    else { b.bought += p.total; b.paid += p.paidNow; }
  }
  for (const p of payments) {
    const b = map.get(p.supplierId)!;
    if (before(p.date)) b.opening -= p.amount;
    else b.paid += p.amount;
  }
  for (const b of map.values()) b.closing = b.opening + b.bought - b.paid;
  return suppliers.map((s) => ({ ...s, ...map.get(s.id)! }));
}

/** Điều kiện lọc phiếu theo ngày cỗ (phiếu cũ chưa có forDate thì lấy ngày nhập) */
export const forDateWhere = (d: Date | { gte?: Date; lte?: Date }) => ({ OR: [{ forDate: d }, { forDate: null, date: d }] });

/**
 * Số lượng đã mua cho cỗ ngày ("YYYY-MM-DD") theo nguyên liệu, kể cả mua từ hôm trước.
 * early = phần mua trước ngày đó (đã nằm trong số tồn kho tính đến hết hôm trước, không được trừ hai lần).
 */
export async function boughtOn(date: string) {
  const day = toDay(date);
  const lines = await prisma.purchaseLine.findMany({ where: { purchase: forDateWhere(day) }, include: { purchase: { select: { date: true } } } });
  const all = new Map<string, number>(), early = new Map<string, number>();
  for (const l of lines) {
    all.set(l.ingredientId, (all.get(l.ingredientId) ?? 0) + l.quantity);
    if (l.purchase.date < day) early.set(l.ingredientId, (early.get(l.ingredientId) ?? 0) + l.quantity);
  }
  return { all, early };
}
