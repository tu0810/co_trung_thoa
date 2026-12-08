import { prisma } from "./prisma";
import { latestPrices, shoppingList } from "./cost";
import { boughtOn } from "./purchases";
import { stockBefore } from "./stock";
import { toDay } from "./utils";

export type ShopRow = {
  key: string;
  id: string | null; // id nguyên liệu; null = đồ mua tự do chưa có trong danh mục
  name: string;
  unit: string;
  need: number; // cần theo định mức món
  extra: number; // thêm tay
  stock: number | null;
  bought: number;
  missing: number;
  price: number;
  total: number;
};

/**
 * Danh sách đi chợ 1 ngày ("YYYY-MM-DD") = định mức món của các đơn + đồ thêm tay.
 * Đồ thêm trùng nguyên liệu thì cộng vào cùng dòng; đồ mới thì thành dòng riêng.
 * Còn thiếu = cần + thêm − đã nhập trong ngày − tồn kho.
 */
export async function shoppingDay(date: string, statuses: string[]) {
  const day = toDay(date);
  const [{ orders, items }, bought, stock, extras, prices] = await Promise.all([
    shoppingList(day, statuses),
    boughtOn(date),
    stockBefore(date),
    prisma.shoppingExtra.findMany({ where: { date: day }, include: { ingredient: true }, orderBy: { createdAt: "asc" } }),
    latestPrices(),
  ]);

  const rows = new Map<string, ShopRow>();
  const row = (key: string, id: string | null, name: string, unit: string, price: number) =>
    rows.get(key) ?? rows.set(key, { key, id, name, unit, need: 0, extra: 0, stock: null, bought: 0, missing: 0, price, total: 0 }).get(key)!;

  for (const i of items) row(i.id, i.id, i.name, i.unit, i.price).need += i.qty;
  for (const e of extras) {
    const r = e.ingredient
      ? row(e.ingredient.id, e.ingredient.id, e.ingredient.name, e.ingredient.unit, prices.get(e.ingredient.id) || e.price)
      : row("x:" + e.name.toLowerCase(), null, e.name, e.unit, e.price);
    r.extra += e.quantity;
  }
  for (const r of rows.values()) {
    if (r.id) {
      r.bought = bought.get(r.id) ?? 0;
      r.stock = stock.has(r.id) ? stock.get(r.id)!.qty : null;
    }
    r.missing = r.need + r.extra - r.bought - Math.max(0, r.stock ?? 0);
    r.total = (r.need + r.extra) * r.price;
  }
  const list = [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return {
    orders,
    rows: list,
    extras,
    prices,
    total: list.reduce((s, r) => s + r.total, 0),
    missingCount: list.filter((r) => r.missing > 0.0001).length,
  };
}
