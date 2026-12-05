"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { notifyNewOrder } from "@/lib/notify";
import { timeOrNull, toDay, todayStr } from "@/lib/utils";

export type BookingState = { error?: string };

// Chống spam: tối đa 5 đơn / 10 phút cho mỗi địa chỉ mạng (lưu trong bộ nhớ máy chủ)
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

export async function createBooking(_: BookingState, fd: FormData): Promise<BookingState> {
  // Ô ẩn "website" chỉ máy spam mới điền; gửi nhanh hơn 3 giây sau khi mở trang cũng là máy
  if (String(fd.get("website") ?? "") !== "") return { error: "Không gửi được yêu cầu." };
  if (Date.now() - Number(fd.get("ts") ?? 0) < 3000) return { error: "Bạn gửi nhanh quá, vui lòng thử lại." };
  const h = await headers();
  if (tooMany(h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local")) return { error: "Bạn đã gửi nhiều yêu cầu, vui lòng gọi điện cho chúng tôi." };
  const mode = fd.get("mode");
  const templateId = String(fd.get("templateId") || "");
  const customerName = String(fd.get("customerName") || "").trim();
  // Nhận cả kiểu "0912 345 678", "0912.345.678", "+84912345678"
  const phone = String(fd.get("phone") || "").replace(/[\s.\-()]/g, "").replace(/^\+?84(?=\d{9}$)/, "0");
  const location = String(fd.get("location") || "").trim();
  const date = String(fd.get("eventDate") || "");
  const mamCount = Number(fd.get("mamCount"));
  const note = String(fd.get("note") || "").trim() || null;
  const eventTime = timeOrNull(String(fd.get("eventTime") || ""));

  if (!customerName || !phone || !location || !date) return { error: "Vui lòng nhập đủ thông tin liên hệ, ngày và địa điểm." };
  if (!/^0\d{9,10}$/.test(phone)) return { error: "Số điện thoại không hợp lệ." };
  if (!Number.isInteger(mamCount) || mamCount < 1) return { error: "Số mâm phải là số nguyên ≥ 1." };
  if (date < todayStr()) return { error: "Ngày tổ chức không được ở quá khứ." };

  let dishIds: string[];
  let pricePerMam: number;
  if (mode === "template") {
    const t = await prisma.mamTemplate.findUnique({ where: { id: templateId }, include: { dishes: true } });
    if (!t) return { error: "Vui lòng chọn mâm mẫu." };
    dishIds = t.dishes.map((d) => d.dishId);
    pricePerMam = t.pricePerMam;
  } else {
    dishIds = fd.getAll("dishIds").map(String);
    if (dishIds.length === 0) return { error: "Vui lòng chọn ít nhất 1 món." };
    const dishes = await prisma.dish.findMany({ where: { id: { in: dishIds } } });
    pricePerMam = dishes.reduce((s, d) => s + d.price, 0);
  }

  const session = await getSession();
  const order = await prisma.order.create({
    data: {
      customerName, phone, location, mamCount, pricePerMam, note,
      status: "MOI",
      eventTime,
      eventDate: toDay(date),
      templateId: mode === "template" ? templateId : null,
      userId: session?.user.id ?? null,
      dishes: { create: dishIds.map((dishId) => ({ dishId })) },
    },
  });
  await notifyNewOrder(order);
  redirect(`/dat-co/thanh-cong?id=${order.id}`);
}
