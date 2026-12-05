import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { site } from "@/config/site";
import { ACTIVE_STATUSES, cn, dayStr, toDay, todayStr } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { getSession } from "@/lib/auth";

const shift = (ym: string, n: number) => {
  const d = toDay(ym + "-01");
  d.setUTCMonth(d.getUTCMonth() + n);
  return dayStr(d).slice(0, 7);
};

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const sp = await searchParams;
  const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.thang ?? "") ? sp.thang! : todayStr().slice(0, 7);
  const first = toDay(ym + "-01");
  const next = toDay(shift(ym, 1) + "-01");
  const orders = await prisma.order.findMany({ where: { eventDate: { gte: first, lt: next }, status: { not: "HUY" } }, orderBy: { createdAt: "asc" } });
  const days = Array.from({ length: (next.getTime() - first.getTime()) / 86400000 }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
  const lead = (first.getUTCDay() + 6) % 7; // tuần bắt đầu thứ Hai
  const today = todayStr();
  const staff = (await getSession())?.user.role === "STAFF";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Lịch cỗ tháng {Number(ym.slice(5))}/{ym.slice(0, 4)}</h1>
        <Link href={`?thang=${shift(ym, -1)}`} aria-label="Tháng trước" className={buttonVariants({ variant: "outline", size: "icon" })}><ChevronLeft size={18} /></Link>
        <Link href="/admin/lich" className={buttonVariants({ variant: "outline" })}>Tháng này</Link>
        <Link href={`?thang=${shift(ym, 1)}`} aria-label="Tháng sau" className={buttonVariants({ variant: "outline", size: "icon" })}><ChevronRight size={18} /></Link>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border bg-slate-200 text-sm">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => <div key={d} className="bg-slate-50 py-2 text-center font-medium">{d}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={i} className="bg-slate-50" />)}
        {days.map((d) => {
          const list = orders.filter((o) => dayStr(o.eventDate) === d);
          const mam = list.filter((o) => ACTIVE_STATUSES.includes(o.status)).reduce((s, o) => s + o.mamCount, 0);
          const waiting = list.filter((o) => !ACTIVE_STATUSES.includes(o.status)).length;
          const over = mam > site.maxMamPerDay;
          return (
            <Link key={d} href={staff ? `/admin/phieu-bep?ngay=${d}` : list.length ? `/admin/don?tu=${d}&den=${d}` : `/admin/don/moi?ngay=${d}`} className={cn("min-h-20 bg-white p-1.5 hover:bg-leaf-50 md:min-h-28 md:p-2", over && "bg-brand-50 hover:bg-brand-100")}>
              <span className={cn("inline-block min-w-6 text-center", d === today && "rounded-full bg-leaf-700 px-1 font-semibold leading-6 text-white")}>{Number(d.slice(8))}</span>
              {mam > 0 && <div className={cn("mt-1 font-semibold text-leaf-700", over && "text-brand-700")}>{mam} mâm</div>}
              {over && <div className="text-xs text-brand-700">Quá {site.maxMamPerDay}</div>}
              {waiting > 0 && <div className="text-xs text-slate-600">{waiting} chờ cọc</div>}
              <div className="hidden md:block">{list.slice(0, 2).map((o) => <div key={o.id} className="truncate text-xs text-slate-600">{o.eventTime ? `${o.eventTime} ` : ""}{o.customerName}</div>)}</div>
            </Link>
          );
        })}
        {Array.from({ length: (7 - ((lead + days.length) % 7)) % 7 }, (_, i) => <div key={"t" + i} className="bg-slate-50" />)}
      </div>
      <p className="text-sm text-slate-600">{staff ? "Bấm một ngày để xem phiếu bếp và giao." : "Bấm ngày trống để tạo đơn cho ngày đó."} Ngày vượt {site.maxMamPerDay} mâm được tô đỏ.</p>
    </div>
  );
}
