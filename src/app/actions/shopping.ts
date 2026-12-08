"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth";
import { latestPrices } from "@/lib/cost";
import { toDay } from "@/lib/utils";
import { linkExtras, norm } from "@/lib/shopping";

export type ExtraState = { error?: string; added?: number; at?: number };

const toNum = (s: string) => Number(s.trim().replace(",", ".")) || 0;
/** "20k" -> 20000, "20.000" -> 20000 */
const toMoney = (s: string) => {
  const t = s.trim().toLowerCase();
  if (!t) return 0;
  const k = /k$|nghìn$|ng$/.test(t);
  const n = k ? toNum(t.replace(/[^\d.,]/g, "")) * 1000 : Number(t.replace(/\D/g, ""));
  return Math.round(n) || 0;
};

/**
 * Một dòng gõ nhanh: "tên [số lượng][đơn vị] [giá]"
 * Ví dụ: "Đá viên 5 bao 20k", "Hành lá 2bó", "Túi nilon 1 kg 45000", "Giấy ăn" (mặc định 1)
 */
function parseLine(line: string) {
  const m = line.trim().match(/^(.*?\S)\s+(\d+(?:[.,]\d+)?)\s*([^\d\s][^\s]*)?(?:\s+(\d[\d.,]*\s*(?:k|nghìn|ng|đ)?))?\s*$/i);
  if (!m) return { name: line.trim(), qty: 1, unit: "", price: 0 };
  return { name: m[1].trim(), qty: toNum(m[2]), unit: (m[3] ?? "").trim(), price: toMoney(m[4] ?? "") };
}

/** Thêm đồ đi chợ ngoài định mức món: 1 dòng (các ô) hoặc dán nhiều dòng */
export async function addExtras(_: ExtraState, fd: FormData): Promise<ExtraState> {
  await requireStaff();
  const date = String(fd.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Ngày không hợp lệ." };

  const bulk = String(fd.get("bulk") ?? "");
  const raw = bulk.trim()
    ? bulk.split(/\r?\n/).filter((l) => l.trim()).map(parseLine)
    : [{ name: String(fd.get("name") ?? "").trim(), qty: toNum(String(fd.get("qty") ?? "")) || 1, unit: String(fd.get("unit") ?? "").trim(), price: toMoney(String(fd.get("price") ?? "")) }];
  if (!raw.length || !raw[0].name) return { error: "Nhập tên đồ cần mua." };

  const [ings, prices] = await Promise.all([prisma.ingredient.findMany({ select: { id: true, name: true, unit: true } }), latestPrices()]);
  const byName = new Map(ings.map((i) => [norm(i.name), i]));
  const data = [];
  for (const [n, r] of raw.entries()) {
    if (!r.name) continue;
    if (r.qty <= 0) return { error: `Dòng ${n + 1}: số lượng phải lớn hơn 0.` };
    const ing = byName.get(norm(r.name));
    // Nguyên liệu có sẵn mà gõ đơn vị khác (vd danh mục tính kg, gõ "bó"): không tự đổi đơn vị được, báo để sửa
    if (ing && r.unit && norm(r.unit) !== norm(ing.unit))
      return { error: `Dòng ${n + 1}: "${ing.name}" trong danh mục tính theo ${ing.unit}, hãy nhập số lượng theo ${ing.unit}.` };
    data.push({
      date: toDay(date),
      name: ing?.name ?? r.name,
      // Nguyên liệu có sẵn: số lượng tính theo đơn vị của nguyên liệu
      unit: ing?.unit ?? (r.unit || "cái"),
      quantity: r.qty,
      price: r.price || (ing ? prices.get(ing.id) ?? 0 : 0),
      ingredientId: ing?.id ?? null,
    });
  }
  // Món đã có trong ngày (cùng tên, cùng đơn vị) thì cộng dồn số lượng thay vì thêm dòng trùng
  const existing = await prisma.shoppingExtra.findMany({ where: { date: toDay(date) } });
  for (const d of data) {
    const same = existing.find((e) => norm(e.name) === norm(d.name) && norm(e.unit) === norm(d.unit));
    if (same) {
      same.quantity += d.quantity;
      await prisma.shoppingExtra.update({ where: { id: same.id }, data: { quantity: same.quantity, ...(d.price ? { price: d.price } : {}) } });
    } else existing.push(await prisma.shoppingExtra.create({ data: d }));
  }
  await linkExtras();
  revalidatePath("/admin", "layout");
  return { added: data.length, at: Date.now() };
}

export async function deleteExtra(fd: FormData) {
  await requireStaff();
  await prisma.shoppingExtra.deleteMany({ where: { id: String(fd.get("id") ?? "") } });
  revalidatePath("/admin", "layout");
}
