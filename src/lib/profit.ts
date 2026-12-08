import { prisma } from "./prisma";
import { costCalculator, latestPrices, wasteFactor } from "./cost";
import { MONEY_STATUSES } from "./finance";
import { forDateWhere } from "./purchases";
import { ACTIVE_STATUSES, dayStr, debtOf } from "./utils";

export type OrderProfit = {
  id: string;
  customerName: string;
  eventDate: Date;
  status: string;
  mamCount: number;
  revenue: number;
  stdCost: number; // tiền hàng theo định mức (đã chốt hoặc ước tính)
  ingredient: number; // nguyên liệu: phiếu chợ chia cho đám + đồ lấy từ kho; chưa có phiếu thì = định mức
  accessory: number; // phụ kiện, đồ thêm (hàng trên phiếu không thuộc định mức món nào)
  labor: number; // công thợ gắn với đám
  other: number; // chi phí phát sinh ghi trong đơn
  real: boolean; // true: nguyên liệu lấy từ phiếu chợ thật; false: chưa có phiếu nguyên liệu, dùng định mức
  profit: number;
  debt: number;
};
type Dated = { date: Date; amount: number };

/**
 * Lãi lỗ từng đám (đơn đã cọc / hoàn thành / hủy có giữ tiền) có ngày cỗ trong [gte, lte], và các khoản không thuộc đám nào.
 *
 * Tiền chợ của đám = các phiếu "mua cho cỗ ngày" đó:
 *  - phiếu chọn riêng 1 đám thì tính hết cho đám đó;
 *  - phiếu chung thì chia cho các đám trong ngày theo tiền hàng định mức (không có định mức thì theo số mâm);
 *  - ngày đó không có đám nào (hoặc đám đã hủy) thì vào "hàng không gắn cỗ".
 * Hàng có theo dõi tồn kho (đồ khô) không chia theo phiếu: đám tính theo định mức × giá, vì dùng từ kho.
 * Dòng phiếu là nguyên liệu có trong định mức món -> "nguyên liệu"; còn lại (đá, túi, ga, đồ thêm tay...) -> "phụ kiện".
 */
export async function profitReport(gte: Date, lte: Date) {
  const range = { gte, lte };
  const [orders, purchases, looseShifts, generals, recipes, calc, prices] = await Promise.all([
    prisma.order.findMany({
      where: { status: { in: MONEY_STATUSES }, eventDate: range },
      include: { dishes: { select: { dishId: true } }, expenses: { select: { amount: true } }, shifts: { select: { amount: true } } },
      orderBy: [{ eventDate: "asc" }, { createdAt: "asc" }],
    }),
    prisma.purchase.findMany({
      where: forDateWhere(range),
      select: { date: true, forDate: true, orderId: true, lines: { select: { ingredientId: true, amount: true, ingredient: { select: { trackStock: true } } } } },
    }),
    // Công không gắn cỗ, hoặc gắn đơn chưa chốt: tính theo ngày công
    prisma.workShift.findMany({
      where: { date: range, OR: [{ orderId: null }, { order: { status: { notIn: MONEY_STATUSES } } }] },
      select: { date: true, amount: true },
    }),
    prisma.expense.findMany({ where: { date: range }, select: { date: true, amount: true } }),
    prisma.dishIngredient.findMany({ select: { dishId: true, ingredientId: true, quantity: true, ingredient: { select: { trackStock: true, wastePct: true } } } }),
    costCalculator(),
    latestPrices(),
  ]);

  const inRecipe = new Set(recipes.map((r) => r.ingredientId));
  // Tiền đồ lấy từ kho cho 1 mâm của từng món
  const stockPerDish = new Map<string, number>();
  for (const r of recipes)
    if (r.ingredient.trackStock)
      stockPerDish.set(r.dishId, (stockPerDish.get(r.dishId) ?? 0) + r.quantity * wasteFactor(r.ingredient.wastePct) * (prices.get(r.ingredientId) ?? 0));

  const rows = new Map<string, OrderProfit & { bought: number; buyAcc: number; fromStock: number }>();
  for (const o of orders) {
    const active = ACTIVE_STATUSES.includes(o.status);
    const ids = o.dishes.map((d) => d.dishId);
    rows.set(o.id, {
      id: o.id, customerName: o.customerName, eventDate: o.eventDate, status: o.status, mamCount: o.mamCount,
      revenue: active ? o.pricePerMam * o.mamCount : Math.max(0, o.deposit + o.paid),
      stdCost: active ? o.lockedCost ?? Math.round(calc.perMam(ids) * o.mamCount) : 0,
      ingredient: 0, accessory: 0,
      labor: o.shifts.reduce((s, x) => s + x.amount, 0),
      other: o.expenses.reduce((s, x) => s + x.amount, 0),
      real: false, profit: 0, debt: debtOf(o),
      bought: 0, buyAcc: 0,
      fromStock: active ? Math.round(ids.reduce((s, id) => s + (stockPerDish.get(id) ?? 0), 0) * o.mamCount) : 0,
    });
  }
  const activeByDay = new Map<string, string[]>();
  for (const o of orders) if (ACTIVE_STATUSES.includes(o.status)) activeByDay.set(dayStr(o.eventDate), [...(activeByDay.get(dayStr(o.eventDate)) ?? []), o.id]);

  const unassigned: Dated[] = [];
  for (const p of purchases) {
    let ing = 0, acc = 0;
    for (const l of p.lines) {
      if (l.ingredient.trackStock) continue; // vào kho, tính khi dùng
      if (inRecipe.has(l.ingredientId)) ing += l.amount;
      else acc += l.amount;
    }
    if (!ing && !acc) continue;
    const day = p.forDate ?? p.date;
    const own = p.orderId ? rows.get(p.orderId) : undefined;
    const targets = own && ACTIVE_STATUSES.includes(own.status) ? [own.id] : p.orderId ? [] : activeByDay.get(dayStr(day)) ?? [];
    if (!targets.length) { unassigned.push({ date: day, amount: ing + acc }); continue; }
    // Chia theo tiền hàng định mức, không có thì theo số mâm; đám cuối nhận phần lẻ để tổng khớp phiếu
    const w = targets.map((id) => rows.get(id)!.stdCost);
    const weights = w.some((x) => x > 0) ? w : targets.map((id) => rows.get(id)!.mamCount);
    const sum = weights.reduce((s, x) => s + x, 0);
    let leftIng = ing, leftAcc = acc;
    targets.forEach((id, i) => {
      const r = rows.get(id)!;
      const last = i === targets.length - 1;
      const a = last ? leftIng : Math.round((ing * weights[i]) / sum);
      const b = last ? leftAcc : Math.round((acc * weights[i]) / sum);
      leftIng -= a; leftAcc -= b;
      r.bought += a; r.buyAcc += b;
      if (a > 0) r.real = true; // chỉ phiếu có nguyên liệu mới thay định mức; phiếu toàn phụ kiện thì vẫn tính nguyên liệu theo định mức
    });
  }

  const list: OrderProfit[] = [...rows.values()].map(({ bought, buyAcc, fromStock, ...r }) => {
    const ingredient = r.real ? bought + fromStock : r.stdCost;
    const profit = r.revenue - ingredient - buyAcc - r.labor - r.other;
    return { ...r, ingredient, accessory: buyAcc, profit };
  });
  return { orders: list, unassigned, looseLabor: looseShifts as Dated[], general: generals as Dated[] };
}

export type Totals = {
  revenue: number; stdCost: number; ingredient: number; accessory: number; labor: number; other: number;
  general: number; looseLabor: number; unassigned: number; stdProfit: number; profit: number;
};

/** Cộng dồn theo nhóm (ngày/tuần/tháng): đám theo ngày cỗ, các khoản chung theo ngày phát sinh */
export function sumBy(r: Awaited<ReturnType<typeof profitReport>>, key: (d: Date) => string) {
  const m = new Map<string, Totals>();
  const get = (k: string) =>
    m.get(k) ?? m.set(k, { revenue: 0, stdCost: 0, ingredient: 0, accessory: 0, labor: 0, other: 0, general: 0, looseLabor: 0, unassigned: 0, stdProfit: 0, profit: 0 }).get(k)!;
  for (const o of r.orders) {
    const t = get(key(o.eventDate));
    t.revenue += o.revenue; t.stdCost += o.stdCost; t.ingredient += o.ingredient; t.accessory += o.accessory; t.labor += o.labor; t.other += o.other;
    t.profit += o.profit; t.stdProfit += o.revenue - o.stdCost - o.labor - o.other;
  }
  for (const [list, f] of [[r.general, "general"], [r.looseLabor, "looseLabor"], [r.unassigned, "unassigned"]] as const)
    for (const x of list) {
      const t = get(key(x.date));
      t[f] += x.amount;
      t.profit -= x.amount;
      if (f !== "unassigned") t.stdProfit -= x.amount;
    }
  return m;
}
