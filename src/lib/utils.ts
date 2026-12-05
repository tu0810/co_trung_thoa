import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const vnd = (n: number) => new Intl.NumberFormat("vi-VN").format(Math.round(n)) + " đ";
export const num = (n: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(n);

/** "YYYY-MM-DD" -> Date 00:00 UTC (mọi ngày trong DB lưu kiểu này) */
export const toDay = (s: string) => new Date(s + "T00:00:00.000Z");
/** Date -> "YYYY-MM-DD" */
export const dayStr = (d: Date) => d.toISOString().slice(0, 10);
/** Hôm nay theo giờ Việt Nam, dạng "YYYY-MM-DD" */
export const todayStr = () => dayStr(new Date(Date.now() + 7 * 3600 * 1000));
export const addDays = (s: string, n: number) => dayStr(new Date(toDay(s).getTime() + n * 86400000));
export const fmtDate = (d: Date) => dayStr(d).split("-").reverse().join("/");

export const STATUS: Record<string, { label: string; color: string }> = {
  BAO_GIA: { label: "Báo giá", color: "bg-slate-100 text-slate-700" },
  DA_COC: { label: "Đã cọc", color: "bg-amber-100 text-amber-800" },
  HOAN_THANH: { label: "Hoàn thành", color: "bg-green-100 text-green-800" },
  HUY: { label: "Hủy", color: "bg-red-100 text-red-700" },
};
/** Trạng thái được tính là "đơn thật" (vào doanh thu & đi chợ) */
export const ACTIVE_STATUSES = ["DA_COC", "HOAN_THANH"];
