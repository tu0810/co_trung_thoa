import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { lastMonths, monthlyReport } from "@/lib/report";
import { profitReport } from "@/lib/profit";
import { PAY_KIND, PAY_METHOD, STATUS, dayStr, debtOf, orderTotal, toDay, todayStr } from "@/lib/utils";

/** File CSV có BOM để Excel mở đúng tiếng Việt */
function csv(name: string, head: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = "﻿" + [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}-${todayStr()}.csv"` },
  });
}

export async function GET(req: Request) {
  const s = await getSession();
  if (s?.user.role !== "ADMIN") return new Response("Không có quyền", { status: 403 });
  const u = new URL(req.url).searchParams;
  const tu = u.get("tu") ?? "";
  const den = u.get("den") ?? "";
  const date = { ...(tu ? { gte: toDay(tu) } : {}), ...(den ? { lte: toDay(den) } : {}) };
  const d = (x: Date) => dayStr(x).split("-").reverse().join("/");

  switch (u.get("loai")) {
    case "thang": {
      const rows = await monthlyReport(lastMonths(todayStr().slice(0, 7), 12));
      return csv("lai-lo-theo-thang", ["Tháng", "Số cỗ", "Số mâm", "Doanh thu", "Nguyên liệu", "Phụ kiện", "Công thợ", "Chi phí đơn", "Chi phí chung", "Lãi", "Tiền hàng định mức", "Lãi định mức", "Tiền chợ thực chi", "Tiền khách trả"],
        rows.map((r) => [r.month, r.orders, r.mam, r.revenue, r.ingredient, r.accessory, r.labor + r.looseLabor, r.other, r.general + r.unassigned, r.profit, r.stdCost, r.stdProfit, r.bought, r.cashIn]));
    }
    case "lai-dam": {
      const r = await profitReport(toDay(tu || "2000-01-01"), toDay(den || "2100-01-01"));
      return csv("lai-tung-dam", ["Ngày cỗ", "Khách", "Trạng thái", "Số mâm", "Doanh thu", "Nguyên liệu", "Theo phiếu chợ", "Phụ kiện", "Công thợ", "Chi phí khác", "Lãi"],
        r.orders.map((o) => [d(o.eventDate), o.customerName, STATUS[o.status]?.label, o.mamCount, o.revenue, o.ingredient, o.real ? "Có" : "Định mức", o.accessory, o.labor, o.other, o.profit]));
    }
    case "don": {
      const os = await prisma.order.findMany({ where: { eventDate: date }, include: { template: true, expenses: true, shifts: true }, orderBy: { eventDate: "asc" } });
      return csv("don-hang", ["Ngày", "Giờ", "Khách", "SĐT", "Địa điểm", "Trạng thái", "Mâm", "Số mâm", "Giá / mâm", "Phụ thu − giảm giá", "Tổng", "Đã cọc", "Đã thanh toán", "Còn nợ", "Tiền hàng đã chốt", "Chi phí đơn", "Công thợ", "Ghi chú"],
        os.map((o) => [d(o.eventDate), o.eventTime, o.customerName, o.phone, o.location, STATUS[o.status]?.label, o.template?.name ?? "Tự chọn", o.mamCount, o.pricePerMam, o.chargeTotal, orderTotal(o), o.deposit, o.paid, debtOf(o), o.lockedCost, o.expenses.reduce((t, x) => t + x.amount, 0), o.shifts.reduce((t, x) => t + x.amount, 0), o.note]));
    }
    case "thu-tien": {
      const ps = await prisma.customerPayment.findMany({ where: { date }, include: { order: true }, orderBy: { date: "asc" } });
      return csv("thu-tien-khach", ["Ngày", "Khách", "Ngày cỗ", "Loại", "Hình thức", "Số tiền", "Người ghi", "Ghi chú"],
        ps.map((p) => [d(p.date), p.order.customerName, d(p.order.eventDate), PAY_KIND[p.kind], PAY_METHOD[p.method], p.kind === "HOAN" ? -p.amount : p.amount, p.createdBy, p.note]));
    }
    case "nhap": {
      const ls = await prisma.purchaseLine.findMany({ where: { purchase: { date } }, include: { ingredient: true, purchase: { include: { supplier: true } } }, orderBy: { purchase: { date: "asc" } } });
      return csv("hang-nhap", ["Ngày", "Nhà cung cấp", "Nguyên liệu", "Đơn vị", "Số lượng", "Đơn giá", "Thành tiền"],
        ls.map((l) => [d(l.purchase.date), l.purchase.supplier?.name ?? "Mua lẻ", l.ingredient.name, l.ingredient.unit, l.quantity, l.unitPrice, l.amount]));
    }
    case "cong": {
      const ss = await prisma.workShift.findMany({ where: { date }, include: { worker: true, order: true }, orderBy: { date: "asc" } });
      return csv("cong-tho", ["Ngày", "Thợ", "Cỗ", "Tiền công", "Ghi chú"], ss.map((x) => [d(x.date), x.worker.name, x.order?.customerName, x.amount, x.note]));
    }
    case "chi-phi": {
      const es = await prisma.expense.findMany({ where: { date }, orderBy: { date: "asc" } });
      return csv("chi-phi-chung", ["Ngày", "Khoản", "Số tiền", "Ghi chú"], es.map((e) => [d(e.date), e.category, e.amount, e.note]));
    }
  }
  return new Response("Không rõ loại báo cáo", { status: 400 });
}
