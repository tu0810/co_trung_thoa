"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff, staffRole } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { latestPrices } from "@/lib/cost";
import { dayStr, toDay } from "@/lib/utils";
import { findIngredientByName, linkExtras, norm } from "@/lib/shopping";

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
  await audit(`Thêm ${data.length} đồ đi chợ ngày ${date.split("-").reverse().join("/")}`, data.map((d) => `${d.name} ${d.quantity} ${d.unit}`).join(", "), `/admin/di-cho?ngay=${date}`);
  revalidatePath("/admin", "layout");
  return { added: data.length, at: Date.now() };
}

export type Result = { error?: string };
const NO_RIGHT = { error: "Bạn không có quyền sửa danh sách đi chợ." };
const show = (e: { name: string; quantity: number; unit: string }) => `${e.name} ${String(e.quantity).replace(".", ",")} ${e.unit}`;

/** Sửa 1 đồ thêm tay: tên, số lượng, đơn vị, giá ước tính */
export async function updateExtra(fd: FormData): Promise<Result> {
  if (!(await staffRole())) return NO_RIGHT;
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  const quantity = toNum(String(fd.get("qty") ?? ""));
  let unit = String(fd.get("unit") ?? "").trim();
  const price = toMoney(String(fd.get("price") ?? ""));
  if (!name) return { error: "Nhập tên đồ cần mua." };
  if (!(quantity > 0)) return { error: "Số lượng phải lớn hơn 0." };
  const old = await prisma.shoppingExtra.findUnique({ where: { id } });
  if (!old) return { error: "Món này đã bị xóa, tải lại trang." };

  // Tên trùng nguyên liệu có sẵn: phải cùng đơn vị, nối luôn vào nguyên liệu
  const ing = await findIngredientByName(name);
  if (ing) {
    if (unit && norm(unit) !== norm(ing.unit)) return { error: `"${ing.name}" trong danh mục tính theo ${ing.unit}, hãy nhập số lượng theo ${ing.unit}.` };
    unit = ing.unit;
  } else if (!unit) return { error: "Nhập đơn vị (kg, bó, gói...)." };

  // Không để 2 dòng cùng tên, cùng đơn vị trong một ngày
  const dup = (await prisma.shoppingExtra.findMany({ where: { date: old.date, id: { not: id } } })).find((e) => norm(e.name) === norm(ing?.name ?? name) && norm(e.unit) === norm(unit));
  if (dup) return { error: `Ngày này đã có "${dup.name}" (${dup.unit}). Sửa số lượng dòng đó hoặc xóa bớt một dòng.` };

  const e = await prisma.shoppingExtra.update({ where: { id }, data: { name: ing?.name ?? name, unit, quantity, price, ingredientId: ing?.id ?? null } });
  await audit("Sửa đồ đi chợ", `${show(old)} → ${show(e)}${e.price !== old.price ? `, giá ${e.price.toLocaleString("vi-VN")} đ` : ""}`, `/admin/di-cho?ngay=${dayStr(e.date)}`);
  revalidatePath("/admin", "layout");
  return {};
}

export async function deleteExtra(fd: FormData): Promise<Result> {
  if (!(await staffRole())) return NO_RIGHT;
  const e = await prisma.shoppingExtra.findUnique({ where: { id: String(fd.get("id") ?? "") } });
  if (!e) return {}; // đã xóa rồi
  await prisma.shoppingExtra.delete({ where: { id: e.id } });
  await audit("Xóa đồ đi chợ", show(e), `/admin/di-cho?ngay=${dayStr(e.date)}`);
  revalidatePath("/admin", "layout");
  return {};
}

/** Chỉnh 1 dòng đi chợ trước khi mua: số mua, đơn giá, bỏ không mua, ghi chú. Ô để trống = dùng số tự tính. */
export async function saveAdjust(fd: FormData): Promise<Result> {
  if (!(await staffRole())) return NO_RIGHT;
  const date = String(fd.get("date") ?? "");
  const key = String(fd.get("key") ?? "");
  const name = String(fd.get("name") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !key) return { error: "Dữ liệu không hợp lệ, tải lại trang." };
  const qtyRaw = String(fd.get("qty") ?? "").trim();
  const priceRaw = String(fd.get("price") ?? "").trim();
  const qty = qtyRaw ? toNum(qtyRaw) : null;
  if (qtyRaw && !(Number(qtyRaw.replace(",", ".")) >= 0)) return { error: "Số lượng mua không hợp lệ." };
  const price = priceRaw ? toMoney(priceRaw) : null;
  const skip = fd.get("skip") === "1";
  const note = String(fd.get("note") ?? "").trim() || null;
  const where = { date_key: { date: toDay(date), key } };
  if (qty == null && price == null && !skip && !note) {
    await prisma.shoppingAdjust.deleteMany({ where: { date: toDay(date), key } });
  } else {
    const data = { qty, price, skip, note };
    await prisma.shoppingAdjust.upsert({ where, create: { date: toDay(date), key, ...data }, update: data });
  }
  const parts = [qty != null && `mua ${String(qty).replace(".", ",")}`, price != null && `giá ${price.toLocaleString("vi-VN")} đ`, skip && "không mua", note && `ghi chú: ${note}`].filter(Boolean);
  await audit(`Chỉnh đi chợ ngày ${date.split("-").reverse().join("/")}`, `${name}: ${parts.join(", ") || "về số tự tính"}`, `/admin/di-cho?ngay=${date}`);
  revalidatePath("/admin", "layout");
  return {};
}
