import { prisma } from "./prisma";
import { latestPrices, shoppingList } from "./cost";
import { boughtOn } from "./purchases";
import { stockBefore } from "./stock";
import { toDay } from "./utils";

/** So tên / đơn vị không phân biệt hoa thường, khoảng trắng thừa */
export const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** Tìm nguyên liệu theo tên (không phân biệt hoa thường) */
export async function findIngredientByName(name: string) {
  const all = await prisma.ingredient.findMany({ select: { id: true, name: true, unit: true } });
  return all.find((i) => norm(i.name) === norm(name)) ?? null;
}

/**
 * Nối đồ đi chợ thêm tay (chưa gắn nguyên liệu) vào nguyên liệu cùng tên, cùng đơn vị.
 * Để đồ thêm tay được trừ đúng vào tồn kho và gộp đúng dòng khi đi chợ.
 */
export async function linkExtras() {
  const [extras, ings] = await Promise.all([
    prisma.shoppingExtra.findMany({ where: { ingredientId: null }, select: { id: true, name: true, unit: true } }),
    prisma.ingredient.findMany({ select: { id: true, name: true, unit: true } }),
  ]);
  const byName = new Map(ings.map((i) => [norm(i.name), i]));
  let n = 0;
  for (const e of extras) {
    const ing = byName.get(norm(e.name));
    if (!ing || norm(ing.unit) !== norm(e.unit)) continue;
    await prisma.shoppingExtra.update({ where: { id: e.id }, data: { ingredientId: ing.id, name: ing.name, unit: ing.unit } });
    n++;
  }
  return n;
}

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
 * Còn thiếu = cần + thêm − đã mua cho cỗ ngày này (kể cả mua hôm trước) − tồn kho.
 */
export async function shoppingDay(date: string, statuses: string[]) {
  const day = toDay(date);
  const [{ orders, items }, bought, stock, extras, prices] = await Promise.all([
    shoppingList(day, statuses),
    boughtOn(date),
    stockBefore(date),
    prisma.shoppingExtra.findMany({ where: { date: day }, include: { ingredient: true }, orderBy: { createdAt: "asc" } }),
    latestPrices(day), // giá tính đến ngày đi chợ (ngày đã có phiếu nhập thì là giá nhập)
  ]);

  const rows = new Map<string, ShopRow>();
  const row = (key: string, id: string | null, name: string, unit: string, price: number) =>
    rows.get(key) ?? rows.set(key, { key, id, name, unit, need: 0, extra: 0, stock: null, bought: 0, missing: 0, price, total: 0 }).get(key)!;

  for (const i of items) row(i.id, i.id, i.name, i.unit, i.price).need += i.qty;
  for (const e of extras) {
    const r = e.ingredient
      ? row(e.ingredient.id, e.ingredient.id, e.ingredient.name, e.ingredient.unit, prices.get(e.ingredient.id) || e.price)
      : row("x:" + norm(e.name) + "|" + norm(e.unit), null, e.name, e.unit, e.price); // khác đơn vị thì không cộng chung
    r.extra += e.quantity;
    if (!r.price) r.price = e.price; // nguyên liệu chưa có giá: dùng giá ước tính gõ tay
  }
  for (const r of rows.values()) {
    if (r.id) {
      r.bought = bought.all.get(r.id) ?? 0;
      // Hàng mua hôm trước cho cỗ này đã nằm trong tồn kho: bỏ ra khỏi tồn để không trừ hai lần
      r.stock = stock.has(r.id) ? Math.round((stock.get(r.id)!.qty - (bought.early.get(r.id) ?? 0)) * 100) / 100 : null;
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
