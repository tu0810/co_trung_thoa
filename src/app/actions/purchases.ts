"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireStaff, staffRole } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { syncDayPrices } from "@/lib/purchases";
import { findIngredientByName, linkExtras } from "@/lib/shopping";
import { dayStr, fmtDate, toDay, todayStr } from "@/lib/utils";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
/** Tiền "15.000" -> 15000 */
const money = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/\D/g, "")) || 0;
/** Số lượng "3,5" hoặc "3.5" -> 3.5 */
const qty = (v: FormDataEntryValue | null) => Number(String(v ?? "").trim().replace(",", ".")) || 0;
const day = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? toDay(s) : toDay(todayStr()));
const back = (path: string, loi: string) => redirect(`${path}${path.includes("?") ? "&" : "?"}loi=${encodeURIComponent(loi)}`);

function refresh() {
  revalidatePath("/admin", "layout");
}

// ---------- Phiếu nhập ----------
export type PurchaseState = { error?: string };

export async function savePurchase(_: PurchaseState, fd: FormData): Promise<PurchaseState> {
  await requireStaff();
  const id = str(fd, "id");
  const date = day(str(fd, "date"));

  // Nhà cung cấp: chọn sẵn, tạo mới tại chỗ, hoặc để trống = mua lẻ
  let supplierId: string | null = str(fd, "supplierId") || null;
  if (supplierId === "new") {
    const name = str(fd, "newSupplier");
    if (!name) return { error: "Nhập tên nhà cung cấp mới." };
    const s = (await prisma.supplier.findUnique({ where: { name } })) ?? (await prisma.supplier.create({ data: { name } }));
    supplierId = s.id;
  }

  const ids = fd.getAll("lineIng").map(String);
  const names = fd.getAll("lineName").map((x) => String(x).trim());
  const units = fd.getAll("lineUnit").map((x) => String(x).trim());
  const qtys = fd.getAll("lineQty").map(qty);
  const amounts = fd.getAll("lineAmount").map(money);

  const lines: { ingredientId: string; quantity: number; amount: number; unitPrice: number }[] = [];
  for (let i = 0; i < names.length; i++) {
    if (!names[i] && !ids[i]) continue;
    if (qtys[i] <= 0) return { error: `Dòng ${i + 1}: nhập số lượng lớn hơn 0.` };
    if (amounts[i] <= 0) return { error: `Dòng ${i + 1}: nhập đơn giá hoặc thành tiền.` };
    let ingredientId = ids[i];
    if (!ingredientId) {
      // Nguyên liệu mới: thêm vào danh mục ngay
      // Tìm không phân biệt hoa thường để không tạo trùng "Hành lá" / "hành lá"
      const found = await findIngredientByName(names[i]);
      if (found) {
        if (units[i] && units[i].toLowerCase() !== found.unit.toLowerCase())
          return { error: `Dòng ${i + 1}: "${found.name}" trong danh mục tính theo ${found.unit}, hãy nhập số lượng theo ${found.unit}.` };
        ingredientId = found.id;
      } else {
        if (!units[i]) return { error: `Dòng ${i + 1}: "${names[i]}" là nguyên liệu mới, nhập đơn vị (kg, con, bó...).` };
        ingredientId = (await prisma.ingredient.create({ data: { name: names[i], unit: units[i] } })).id;
      }
    }
    lines.push({ ingredientId, quantity: qtys[i], amount: amounts[i], unitPrice: Math.round(amounts[i] / qtys[i]) });
  }
  if (!lines.length) return { error: "Phiếu cần ít nhất một dòng nguyên liệu." };
  // Đồ thêm tay trong danh sách đi chợ cùng tên, cùng đơn vị: nối vào nguyên liệu (kể cả nguyên liệu vừa tạo)
  await linkExtras();

  // Mua cho cỗ ngày nào / đám nào (mua hôm trước cho cỗ hôm sau vẫn tính đúng)
  const orderId = str(fd, "orderId") || null;
  const order = orderId ? await prisma.order.findUnique({ where: { id: orderId } }) : null;
  const forDate = order?.eventDate ?? (/^\d{4}-\d{2}-\d{2}$/.test(str(fd, "forDate")) ? toDay(str(fd, "forDate")) : date);

  const total = lines.reduce((s, l) => s + l.amount, 0);
  // Mua lẻ không ghi nợ ai, coi như trả đủ
  const paidNow = supplierId ? money(fd.get("paidNow")) : total;
  const data = { date, forDate, orderId: order?.id ?? null, supplierId, total, paidNow, note: str(fd, "note") || null };

  const old = id ? await prisma.purchase.findUnique({ where: { id }, include: { lines: true } }) : null;
  if (id && !old) return { error: "Phiếu không còn tồn tại." };
  const saved = old
    ? await prisma.$transaction(async (tx) => {
        await tx.purchaseLine.deleteMany({ where: { purchaseId: old.id } });
        return tx.purchase.update({ where: { id: old.id }, data: { ...data, lines: { create: lines } } });
      })
    : await prisma.purchase.create({ data: { ...data, lines: { create: lines } } });

  await syncDayPrices([
    ...(old?.lines.map((l) => ({ ingredientId: l.ingredientId, date: old.date })) ?? []),
    ...lines.map((l) => ({ ingredientId: l.ingredientId, date: saved.date })),
  ]);
  await audit(`${old ? "Sửa" : "Tạo"} phiếu nhập ${total.toLocaleString("vi-VN")} đ`, supplierId ? (await prisma.supplier.findUnique({ where: { id: supplierId } }))?.name : "Mua lẻ", `/admin/nhap/${saved.id}`);
  refresh();
  redirect(`/admin/nhap?tu=${dayStr(date)}&den=${dayStr(date)}`);
}

/** Xóa phiếu (kèm các dòng), tính lại giá ngày. Công nợ, sổ quỹ, tồn kho, lãi đều tính từ phiếu nên tự đúng. */
async function removePurchase(id: string) {
  const p = await prisma.purchase.findUnique({ where: { id }, include: { lines: { include: { ingredient: true } }, supplier: true } });
  if (!p) return null;
  await prisma.purchase.delete({ where: { id } });
  await syncDayPrices(p.lines.map((l) => ({ ingredientId: l.ingredientId, date: p.date })));
  await audit(`Xóa phiếu nhập ngày ${fmtDate(p.date)}: ${p.total.toLocaleString("vi-VN")} đ`, `${p.supplier?.name ?? "Mua lẻ"}: ${p.lines.map((l) => l.ingredient.name).join(", ")}`);
  refresh();
  return p;
}

export async function deletePurchase(fd: FormData) {
  await requireAdmin();
  await removePurchase(str(fd, "id"));
  redirect("/admin/nhap");
}

// ---------- Sửa / xóa nhanh ngay trên trang Đi chợ (không chuyển trang) ----------
export type Result = { error?: string; notice?: string };
const NO_STAFF = { error: "Bạn không có quyền sửa phiếu nhập." };
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(toDay(s).getTime());

/**
 * Sau khi đổi dòng: tổng phiếu = Σ dòng. Mua lẻ thì trả ngay = tổng.
 * Có nhà cung cấp: trả ngay không vượt tổng mới (tránh tự sinh "trả dư").
 */
async function recalc(purchaseId: string) {
  const p = await prisma.purchase.findUniqueOrThrow({ where: { id: purchaseId }, include: { lines: true } });
  const total = p.lines.reduce((s, l) => s + l.amount, 0);
  const paidNow = p.supplierId ? Math.min(p.paidNow, total) : total;
  await prisma.purchase.update({ where: { id: p.id }, data: { total, paidNow } });
  return { before: p.paidNow, paidNow, total };
}

/** Sửa số lượng / thành tiền 1 dòng phiếu */
export async function updatePurchaseLine(fd: FormData): Promise<Result> {
  if (!(await staffRole())) return NO_STAFF;
  const quantity = qty(fd.get("qty"));
  const amount = money(fd.get("amount"));
  if (!(quantity > 0)) return { error: "Số lượng phải lớn hơn 0." };
  if (amount <= 0) return { error: "Nhập thành tiền lớn hơn 0." };
  const l = await prisma.purchaseLine.findUnique({ where: { id: str(fd, "id") }, include: { ingredient: true, purchase: true } });
  if (!l) return { error: "Dòng này không còn, tải lại trang." };
  await prisma.purchaseLine.update({ where: { id: l.id }, data: { quantity, amount, unitPrice: Math.round(amount / quantity) } });
  const r = await recalc(l.purchaseId);
  await syncDayPrices([{ ingredientId: l.ingredientId, date: l.purchase.date }]);
  const u = l.ingredient.unit;
  await audit(`Sửa dòng phiếu nhập ngày ${fmtDate(l.purchase.date)}`, `${l.ingredient.name}: ${l.quantity} ${u} ${l.amount.toLocaleString("vi-VN")} đ → ${quantity} ${u} ${amount.toLocaleString("vi-VN")} đ`, `/admin/nhap/${l.purchaseId}`);
  refresh();
  return r.paidNow < r.before ? { notice: `Trả ngay giảm còn ${r.paidNow.toLocaleString("vi-VN")} đ cho bằng tổng phiếu.` } : {};
}

/** Xóa 1 dòng phiếu. Dòng cuối cùng thì phải xóa cả phiếu (chỉ chủ). */
export async function deletePurchaseLine(fd: FormData): Promise<Result> {
  if (!(await staffRole())) return NO_STAFF;
  const l = await prisma.purchaseLine.findUnique({ where: { id: str(fd, "id") }, include: { ingredient: true, purchase: { include: { _count: { select: { lines: true } } } } } });
  if (!l) return {};
  if (l.purchase._count.lines <= 1) return { error: "Phiếu chỉ còn dòng này. Muốn bỏ thì xóa cả phiếu." };
  await prisma.purchaseLine.delete({ where: { id: l.id } });
  const r = await recalc(l.purchaseId);
  await syncDayPrices([{ ingredientId: l.ingredientId, date: l.purchase.date }]);
  await audit(`Xóa dòng phiếu nhập ngày ${fmtDate(l.purchase.date)}`, `${l.ingredient.name} ${l.quantity} ${l.ingredient.unit}, ${l.amount.toLocaleString("vi-VN")} đ`, `/admin/nhap/${l.purchaseId}`);
  refresh();
  return r.paidNow < r.before ? { notice: `Trả ngay giảm còn ${r.paidNow.toLocaleString("vi-VN")} đ cho bằng tổng phiếu.` } : {};
}

/** Sửa ngày mua, mua cho cỗ ngày, tính cho đám của 1 phiếu */
export async function updatePurchaseInfo(fd: FormData): Promise<Result> {
  if (!(await staffRole())) return NO_STAFF;
  const p = await prisma.purchase.findUnique({ where: { id: str(fd, "id") }, include: { lines: true } });
  if (!p) return { error: "Phiếu không còn, tải lại trang." };
  if (!isDay(str(fd, "date"))) return { error: "Ngày mua không hợp lệ." };
  if (!isDay(str(fd, "forDate"))) return { error: "Ngày cỗ không hợp lệ." };
  const date = toDay(str(fd, "date"));
  const orderId = str(fd, "orderId") || null;
  const order = orderId ? await prisma.order.findUnique({ where: { id: orderId } }) : null;
  if (orderId && !order) return { error: "Đám đã chọn không còn." };
  const forDate = order?.eventDate ?? toDay(str(fd, "forDate"));
  await prisma.purchase.update({ where: { id: p.id }, data: { date, forDate, orderId: order?.id ?? null } });
  // Đổi ngày mua thì giá ngày cũ và ngày mới đều phải tính lại
  if (date.getTime() !== p.date.getTime())
    await syncDayPrices(p.lines.flatMap((l) => [{ ingredientId: l.ingredientId, date: p.date }, { ingredientId: l.ingredientId, date }]));
  const was = `mua ${fmtDate(p.date)}, cho cỗ ${fmtDate(p.forDate ?? p.date)}`;
  await audit("Sửa ngày/đám phiếu nhập", `${was} → mua ${fmtDate(date)}, cho cỗ ${fmtDate(forDate)}${order ? `, đám ${order.customerName}` : ""}`, `/admin/nhap/${p.id}`);
  refresh();
  return {};
}

/** Xóa cả phiếu từ trang Đi chợ (chỉ chủ) */
export async function deletePurchaseQuick(fd: FormData): Promise<Result> {
  if ((await staffRole()) !== "ADMIN") return { error: "Chỉ chủ mới xóa được cả phiếu nhập." };
  await removePurchase(str(fd, "id"));
  return {};
}

// ---------- Nhà cung cấp ----------
export async function saveSupplier(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const name = str(fd, "name");
  const back_ = id ? `/admin/nha-cung-cap/${id}` : "/admin/nha-cung-cap";
  if (!name) back(back_, "Nhập tên nhà cung cấp.");
  const dup = await prisma.supplier.findUnique({ where: { name } });
  if (dup && dup.id !== id) back(back_, `Đã có nhà cung cấp tên "${name}".`);
  const data = { name, phone: str(fd, "phone") || null, note: str(fd, "note") || null, openingDebt: money(fd.get("openingDebt")) };
  if (id) await prisma.supplier.update({ where: { id }, data: { ...data, active: fd.get("active") === "on" } });
  else await prisma.supplier.create({ data });
  refresh();
}

/** Chỉ xóa được nhà chưa có phiếu hay lần trả nào; còn lại thì cho ngừng dùng để giữ sổ sách */
export async function deleteSupplier(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const used = (await prisma.purchase.count({ where: { supplierId: id } })) + (await prisma.supplierPayment.count({ where: { supplierId: id } }));
  if (used) back(`/admin/nha-cung-cap/${id}`, "Nhà này đã có phiếu nhập hoặc lần trả tiền nên không xóa được. Bỏ chọn \"Đang lấy hàng\" để ẩn khỏi danh sách.");
  await prisma.supplier.delete({ where: { id } });
  refresh();
  redirect("/admin/nha-cung-cap");
}

export async function addPayment(fd: FormData) {
  await requireAdmin();
  const supplierId = str(fd, "supplierId");
  const amount = money(fd.get("amount"));
  if (amount <= 0) back(`/admin/nha-cung-cap/${supplierId}`, "Nhập số tiền trả.");
  const pay = await prisma.supplierPayment.create({ data: { supplierId, amount, date: day(str(fd, "date")), note: str(fd, "note") || null }, include: { supplier: true } });
  await audit(`Trả nhà cung cấp ${amount.toLocaleString("vi-VN")} đ`, pay.supplier.name, `/admin/nha-cung-cap/${supplierId}`);
  refresh();
}

export async function deletePayment(fd: FormData) {
  await requireAdmin();
  const p = await prisma.supplierPayment.delete({ where: { id: str(fd, "id") }, include: { supplier: true } });
  await audit(`Xóa lần trả nhà cung cấp ${p.amount.toLocaleString("vi-VN")} đ`, p.supplier.name, `/admin/nha-cung-cap/${p.supplierId}`);
  refresh();
}

// ---------- Giá tay ----------
/** Sửa giá tay cho hôm nay (dùng khi không nhập hàng nhưng biết giá chợ đã đổi) */
export async function setManualPrice(fd: FormData) {
  await requireAdmin();
  const ingredientId = str(fd, "ingredientId");
  const price = money(fd.get("price"));
  const date = toDay(todayStr());
  if (price <= 0) return;
  const cur = await prisma.ingredientPrice.findUnique({ where: { ingredientId_date: { ingredientId, date } } });
  if (cur?.source === "NHAP") back("/admin/gia", "Hôm nay đã có phiếu nhập nguyên liệu này, giá lấy theo phiếu. Muốn đổi thì sửa phiếu nhập.");
  await prisma.ingredientPrice.upsert({ where: { ingredientId_date: { ingredientId, date } }, create: { ingredientId, date, price, source: "TAY" }, update: { price } });
  refresh();
}
