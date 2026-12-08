"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { toDay, todayStr, vnd } from "@/lib/utils";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const money = (fd: FormData, k: string) => Number(String(fd.get(k) ?? "").replace(/\D/g, "")) || 0;
const day = (fd: FormData, k = "date") => toDay(/^\d{4}-\d{2}-\d{2}$/.test(str(fd, k)) ? str(fd, k) : todayStr());
const refresh = () => revalidatePath("/admin", "layout");

// ---------- Chi phí chung ----------
export async function addExpense(fd: FormData) {
  await requireAdmin();
  const amount = money(fd, "amount");
  const category = str(fd, "category");
  if (!category || amount <= 0) return;
  await prisma.expense.create({ data: { date: day(fd), category, amount, note: str(fd, "note") || null } });
  await audit(`Chi phí chung: ${category} ${vnd(amount)}`, str(fd, "note") || undefined, "/admin/chi-phi");
  refresh();
}

export async function updateExpense(fd: FormData) {
  await requireAdmin();
  const amount = money(fd, "amount");
  const category = str(fd, "category");
  if (!category || amount <= 0) return;
  const e = await prisma.expense.update({ where: { id: str(fd, "id") }, data: { date: day(fd), category, amount, note: str(fd, "note") || null } });
  await audit(`Sửa chi phí chung: ${e.category} ${vnd(e.amount)}`, undefined, "/admin/chi-phi");
  refresh();
}

export async function deleteExpense(fd: FormData) {
  await requireAdmin();
  const e = await prisma.expense.delete({ where: { id: str(fd, "id") } });
  await audit(`Xóa chi phí chung: ${e.category} ${vnd(e.amount)}`, undefined, "/admin/chi-phi");
  refresh();
}

// ---------- Thợ ----------
export async function saveWorker(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const name = str(fd, "name");
  const back = id ? `/admin/nhan-cong/${id}` : "/admin/nhan-cong";
  if (!name) return;
  const dup = await prisma.worker.findUnique({ where: { name } });
  if (dup && dup.id !== id) redirect(`${back}?loi=${encodeURIComponent(`Đã có thợ tên "${name}".`)}`);
  const data = { name, phone: str(fd, "phone") || null, note: str(fd, "note") || null, dailyRate: money(fd, "dailyRate"), openingDebt: money(fd, "openingDebt") };
  if (id) await prisma.worker.update({ where: { id }, data: { ...data, active: fd.get("active") === "on" } });
  else await prisma.worker.create({ data });
  refresh();
}

export async function deleteWorker(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const used = (await prisma.workShift.count({ where: { workerId: id } })) + (await prisma.workerPayment.count({ where: { workerId: id } }));
  if (used) redirect(`/admin/nhan-cong/${id}?loi=${encodeURIComponent('Thợ đã có công hoặc lần trả nên không xóa được. Bỏ chọn "Còn làm" để ẩn.')}`);
  await prisma.worker.delete({ where: { id } });
  refresh();
  redirect("/admin/nhan-cong");
}

/** Chấm công: nhiều thợ cùng một buổi. Số tiền để trống thì lấy tiền công mặc định của từng thợ. */
export async function addShifts(fd: FormData) {
  await requireAdmin();
  const ids = fd.getAll("workerId").map(String).filter(Boolean);
  const orderId = str(fd, "orderId") || null;
  const amount = money(fd, "amount");
  if (!ids.length) return;
  const workers = await prisma.worker.findMany({ where: { id: { in: ids } } });
  const order = orderId ? await prisma.order.findUnique({ where: { id: orderId } }) : null;
  const date = order && !str(fd, "date") ? order.eventDate : day(fd);
  await prisma.workShift.createMany({ data: workers.map((w) => ({ workerId: w.id, orderId, date, amount: amount || w.dailyRate, note: str(fd, "note") || null })) });
  await audit(`Chấm công ${workers.length} thợ`, [workers.map((w) => w.name).join(", "), order?.customerName].filter(Boolean).join(" · "), order ? `/admin/don/${order.id}` : "/admin/nhan-cong");
  refresh();
}

export async function deleteShift(fd: FormData) {
  await requireAdmin();
  const s = await prisma.workShift.delete({ where: { id: str(fd, "id") }, include: { worker: true } });
  await audit(`Xóa công ${vnd(s.amount)}`, s.worker.name, `/admin/nhan-cong/${s.workerId}`);
  refresh();
}

export async function addWorkerPayment(fd: FormData) {
  await requireAdmin();
  const workerId = str(fd, "workerId");
  const amount = money(fd, "amount");
  if (amount <= 0) return;
  const w = await prisma.workerPayment.create({ data: { workerId, amount, date: day(fd), note: str(fd, "note") || null }, include: { worker: true } });
  await audit(`Trả công ${vnd(amount)}`, w.worker.name, `/admin/nhan-cong/${workerId}`);
  refresh();
}

export async function deleteWorkerPayment(fd: FormData) {
  await requireAdmin();
  const p = await prisma.workerPayment.delete({ where: { id: str(fd, "id") }, include: { worker: true } });
  await audit(`Xóa lần trả công ${vnd(p.amount)}`, p.worker.name, `/admin/nhan-cong/${p.workerId}`);
  refresh();
}

// ---------- Kiểm kho ----------
/** Ghi số lượng thực còn trong kho cuối ngày (thường là hôm nay) */
export async function countStock(fd: FormData) {
  await requireAdmin();
  const ingredientId = str(fd, "ingredientId");
  const raw = str(fd, "quantity").replace(",", ".");
  if (raw === "" || isNaN(Number(raw)) || Number(raw) < 0) return;
  const c = await prisma.stockCount.create({ data: { ingredientId, quantity: Number(raw), date: day(fd), note: str(fd, "note") || null }, include: { ingredient: true } });
  await audit(`Kiểm kho: ${c.ingredient.name} còn ${c.quantity} ${c.ingredient.unit}`, undefined, "/admin/ton-kho");
  refresh();
}
