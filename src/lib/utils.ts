import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 15000 -> "15.000" */
export const money = (n: number) => new Intl.NumberFormat("vi-VN").format(Math.round(n));
export const vnd = (n: number) => money(n) + " đ";
export const num = (n: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(n);

/** "YYYY-MM-DD" -> Date 00:00 UTC (mọi ngày trong DB lưu kiểu này) */
export const toDay = (s: string) => new Date(s + "T00:00:00.000Z");
/** Date -> "YYYY-MM-DD" */
export const dayStr = (d: Date) => d.toISOString().slice(0, 10);
/** Hôm nay theo giờ Việt Nam, dạng "YYYY-MM-DD" */
export const todayStr = () => dayStr(new Date(Date.now() + 7 * 3600 * 1000));
export const addDays = (s: string, n: number) => dayStr(new Date(toDay(s).getTime() + n * 86400000));
/** Các khoảng ngày hay dùng. Tuần/tháng tính trọn kỳ để gồm cả phiếu ghi trước cho ngày cỗ sắp tới. */
export function datePresets(today = todayStr()) {
  const d = toDay(today);
  const monday = addDays(today, -((d.getUTCDay() + 6) % 7));
  const m0 = today.slice(0, 8) + "01";
  const prevEnd = addDays(m0, -1);
  const next = toDay(m0);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return [
    { label: "Hôm nay", tu: today, den: today },
    { label: "Tuần này", tu: monday, den: addDays(monday, 6) },
    { label: "Tháng này", tu: m0, den: addDays(dayStr(next), -1) },
    { label: "Tháng trước", tu: prevEnd.slice(0, 8) + "01", den: prevEnd },
  ];
}
/** Số lượng: tối đa 2 chữ số lẻ, dấu phẩy kiểu Việt */
export const qtyStr = (n: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(n);
export const fmtDate = (d: Date) => dayStr(d).split("-").reverse().join("/");

/** Ngày theo giờ Việt Nam của một thời điểm, dạng "YYYY-MM-DD" */
export const vnDay = (d: Date) => dayStr(new Date(d.getTime() + 7 * 3600 * 1000));

export const STATUS: Record<string, { label: string; color: string }> = {
  MOI: { label: "Mới, cần gọi", color: "bg-brand-100 text-brand-800" },
  BAO_GIA: { label: "Báo giá", color: "bg-slate-100 text-slate-700" },
  DA_COC: { label: "Đã cọc", color: "bg-amber-100 text-amber-800" },
  HOAN_THANH: { label: "Hoàn thành", color: "bg-green-100 text-green-800" },
  HUY: { label: "Hủy", color: "bg-red-100 text-red-700" },
};
export const PAY_KIND: Record<string, string> = { COC: "Cọc", THANH_TOAN: "Thanh toán", HOAN: "Hoàn trả khách" };
export const PAY_METHOD: Record<string, string> = { TIEN_MAT: "Tiền mặt", CHUYEN_KHOAN: "Chuyển khoản" };
/** "11:30" hợp lệ thì giữ, không thì null */
export const timeOrNull = (s: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : null);

/** Trạng thái được tính là "đơn thật" (vào doanh thu & đi chợ) */
export const ACTIVE_STATUSES = ["DA_COC", "HOAN_THANH"];

/** Tổng tiền đơn = giá × số mâm + phụ thu − giảm giá */
export const orderTotal = (o: { pricePerMam: number; mamCount: number; chargeTotal: number }) => o.pricePerMam * o.mamCount + o.chargeTotal;

/** Công nợ: chỉ tính đơn đã cọc / hoàn thành */
export const debtOf = (o: { status: string; pricePerMam: number; mamCount: number; chargeTotal: number; deposit: number; paid: number }) =>
  ACTIVE_STATUSES.includes(o.status) ? Math.max(0, orderTotal(o) - o.deposit - o.paid) : 0;
