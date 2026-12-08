import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { mamByDay } from "@/lib/orders";
import { supplierBalances } from "@/lib/purchases";
import { MONEY_STATUSES, orderMoney } from "@/lib/finance";
import { getSession } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { site } from "@/config/site";
import { markCalled } from "@/app/actions/admin";
import { ACTIVE_STATUSES, addDays, dayStr, debtOf, fmtDate, toDay, todayStr, vnd } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { RevenueChart } from "@/components/revenue-chart-lazy";
import { GetForm } from "@/components/get-form";

type By = "ngay" | "tuan" | "thang";

// bcrypt chậm (~100ms) nên nhớ kết quả theo hash; đổi mật khẩu thì hash đổi và được kiểm lại
const sampleCheck = new Map<string, boolean>();
async function isSamplePassword(hash: string) {
  if (!sampleCheck.has(hash)) sampleCheck.set(hash, await bcrypt.compare("admin123", hash));
  return sampleCheck.get(hash)!;
}

function bucket(d: Date, by: By) {
  if (by === "thang") return dayStr(d).slice(0, 7);
  if (by === "tuan") {
    const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000);
    return dayStr(monday);
  }
  return dayStr(d);
}
const bucketLabel = (k: string, by: By) =>
  by === "thang" ? k.split("-").reverse().join("/") : (by === "tuan" ? "T. " : "") + k.slice(5).split("-").reverse().join("/");

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; theo?: By }> }) {
  const sp = await searchParams;
  // Cảnh báo khi còn dùng mật khẩu mẫu hoặc khóa bí mật mẫu
  const me = await prisma.user.findUnique({ where: { id: (await getSession())?.user.id ?? "" }, select: { passwordHash: true } });
  const warnings = [
    me && (await isSamplePassword(me.passwordHash)) && "Bạn đang dùng mật khẩu mẫu admin123.",
    (!process.env.NEXTAUTH_SECRET || process.env.NEXTAUTH_SECRET === "doi-chuoi-bi-mat-nay-khi-deploy") && "NEXTAUTH_SECRET trong file .env vẫn là chuỗi mẫu. Đổi thành một chuỗi ngẫu nhiên dài trước khi đưa web lên mạng.",
  ].filter(Boolean) as string[];
  const tu = sp.tu || addDays(todayStr(), -90);
  const den = sp.den || addDays(todayStr(), 30);
  const by: By = sp.theo ?? "tuan";

  const range = { gte: toDay(tu), lte: toDay(den) };
  const today = toDay(todayStr());
  const soon = toDay(addDays(todayStr(), 30));
  // Chạy mọi truy vấn cùng lúc thay vì lần lượt
  const [orders, calc, generals, shifts, spent, supplierDebt, fresh, upcoming, active, load] = await Promise.all([
    prisma.order.findMany({
      where: { status: { in: MONEY_STATUSES }, eventDate: range },
      include: { dishes: { select: { dishId: true } }, expenses: { select: { amount: true } } },
      orderBy: { eventDate: "asc" },
    }),
    costCalculator(),
    // Chi phí chung + mọi buổi công thợ: trừ vào lãi theo ngày phát sinh (giống Báo cáo lãi lỗ)
    prisma.expense.findMany({ where: { date: range }, select: { date: true, amount: true } }),
    prisma.workShift.findMany({ where: { date: range }, select: { date: true, amount: true, orderId: true } }),
    // Tiền chợ thực chi: tổng phiếu nhập trong khoảng ngày (chỉ có từ khi bắt đầu nhập phiếu)
    prisma.purchase.aggregate({ where: { date: range }, _sum: { total: true } }).then((r) => r._sum.total ?? 0),
    supplierBalances(null, null).then((l) => l.reduce((s, x) => s + Math.max(0, x.closing), 0)),
    prisma.order.findMany({ where: { status: "MOI" }, orderBy: { createdAt: "asc" } }),
    prisma.order.findMany({ where: { status: { in: ["BAO_GIA", "DA_COC"] }, eventDate: { gte: today, lte: soon } }, orderBy: { eventDate: "asc" }, take: 6 }),
    prisma.order.findMany({ where: { status: { in: ACTIVE_STATUSES } }, orderBy: { eventDate: "asc" } }),
    mamByDay(today, toDay(addDays(todayStr(), 365))),
  ]);

  const rows = new Map<string, { label: string; revenue: number; cost: number; other: number; profit: number }>();
  let revenue = 0, cost = 0, other = 0, mam = 0;
  for (const o of orders) {
    // Đơn đã chốt dùng giá vốn cố định; đơn hủy chỉ tính tiền cọc giữ lại
    const { revenue: r, cost: c, other: e } = orderMoney(o, calc.perMam);
    revenue += r; cost += c; other += e; if (o.status !== "HUY") mam += o.mamCount;
    const k = bucket(o.eventDate, by);
    const row = rows.get(k) ?? { label: bucketLabel(k, by), revenue: 0, cost: 0, other: 0, profit: 0 };
    row.revenue += r; row.cost += c; row.other += e; row.profit += r - c - e;
    rows.set(k, row);
  }
  let general = 0;
  for (const g of [...generals, ...shifts]) {
    // Công gắn cỗ vào "chi phí trong đơn + công thợ", còn lại vào "chi phí chung"
    if ("orderId" in g && g.orderId) other += g.amount;
    else general += g.amount;
    const k = bucket(g.date, by);
    const row = rows.get(k) ?? { label: bucketLabel(k, by), revenue: 0, cost: 0, other: 0, profit: 0 };
    row.other += g.amount; row.profit -= g.amount;
    rows.set(k, row);
  }
  const profit = revenue - cost - other - general;
  const debtors = active.filter((o) => debtOf(o) > 0);
  const debt = debtors.reduce((s, o) => s + debtOf(o), 0);
  const overloaded = [...load].filter(([, n]) => n > site.maxMamPerDay).sort();

  const tiles = [
    ["Doanh thu", revenue, "text-brand-700"],
    ["Tiền hàng (theo định mức)", cost, "text-amber-600"],
    ["Tiền chợ thực chi (phiếu nhập)", spent, "text-slate-700"],
    ["Chi phí trong đơn + công thợ", other, "text-slate-600"],
    ["Chi phí chung + công không gắn cỗ", general, "text-slate-600"],
    ["Lãi ròng", profit, profit >= 0 ? "text-green-700" : "text-brand-700"],
    ["Khách còn nợ", debt, "text-brand-700"],
    ["Đang nợ nhà cung cấp", supplierDebt, "text-brand-700"],
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Hôm nay</h1>
        <Link href="/admin/don/moi" className={buttonVariants()}>Tạo đơn</Link>
      </div>
      {warnings.map((w) => (
        <p key={w} className="rounded-lg border border-brass-500 bg-brass-100 p-3 text-sm">
          {w} {w.includes("admin123") && <Link href="/admin/tai-khoan/mat-khau" className="font-semibold underline">Đổi mật khẩu</Link>}
        </p>
      ))}

      {overloaded.map(([d, n]) => (
        <Link key={d} href={`/admin/don?tu=${d}&den=${d}`} className="block rounded-lg bg-brand-50 p-3 text-sm text-brand-800 underline-offset-2 hover:underline">
          Ngày {fmtDate(toDay(d))} đã nhận {n} mâm, quá mức {site.maxMamPerDay} mâm.
        </Link>
      ))}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Card className="p-4">
          <h2 className="font-semibold">Đơn mới cần gọi ({fresh.length})</h2>
          {fresh.length === 0 && <p className="mt-3 text-sm text-slate-600">Đã gọi hết. Khách đặt trên web sẽ hiện ở đây.</p>}
          <ul className="divide-y">
            {fresh.map((o) => (
              <li key={o.id} className="space-y-2 py-3 last:pb-0">
                <Link href={`/admin/don/${o.id}`} className="block hover:text-leaf-700">
                  <span className="font-medium">{o.customerName}</span>
                  <span className="block text-sm text-slate-600">{o.mamCount} mâm, ngày {fmtDate(o.eventDate)}</span>
                </Link>
                <div className="flex gap-2">
                  <a href={`tel:${o.phone}`} className={buttonVariants({ size: "sm" })}>Gọi {o.phone}</a>
                  <form action={markCalled}><input type="hidden" name="id" value={o.id} /><Button size="sm" variant="outline">Đã gọi</Button></form>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4">
          <h2 className="font-semibold">Cỗ sắp tới</h2>
          {upcoming.length === 0 && <p className="mt-3 text-sm text-slate-600">30 ngày tới chưa có cỗ.</p>}
          <ul className="divide-y">
            {upcoming.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/don/${o.id}`} className="flex items-center justify-between gap-2 py-3 hover:text-leaf-700">
                  <span><span className="font-medium">{fmtDate(o.eventDate).slice(0, 5)}{o.eventTime ? ` ${o.eventTime}` : ""} · {o.customerName}</span><span className="block text-sm text-slate-600">{o.mamCount} mâm, {o.location}</span></span>
                  <StatusBadge s={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4">
          <h2 className="flex justify-between font-semibold"><span>Khách còn nợ</span><span className="text-brand-700">{vnd(debt)}</span></h2>
          {debtors.length === 0 && <p className="mt-3 text-sm text-slate-600">Không ai còn nợ.</p>}
          <ul className="divide-y">
            {debtors.slice(0, 6).map((o) => (
              <li key={o.id}>
                <Link href={`/admin/don/${o.id}`} className="flex items-center justify-between gap-2 py-3 hover:text-leaf-700">
                  <span><span className="font-medium">{o.customerName}</span><span className="block text-sm text-slate-600">{o.eventDate < today ? "Đã xong cỗ " : "Cỗ ngày "}{fmtDate(o.eventDate)}</span></span>
                  <span className="whitespace-nowrap font-semibold">{vnd(debtOf(o))}</span>
                </Link>
              </li>
            ))}
          </ul>
          {debtors.length > 6 && <Link href="/admin/don?no=1" className="text-sm text-leaf-700 underline">Xem cả {debtors.length} khách</Link>}
        </Card>
      </div>

      <h2 className="pt-4 text-xl font-bold">Doanh thu và lãi</h2>
      <GetForm className="flex flex-wrap items-end gap-3">
        <div><Label>Từ ngày</Label><Input type="date" name="tu" defaultValue={tu} /></div>
        <div><Label>Đến ngày</Label><Input type="date" name="den" defaultValue={den} /></div>
        <div>
          <Label>Gộp theo</Label>
          <Select name="theo" defaultValue={by}>
            <option value="ngay">Ngày</option>
            <option value="tuan">Tuần</option>
            <option value="thang">Tháng</option>
          </Select>
        </div>
        <Button>Xem</Button>
      </GetForm>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
        {tiles.map(([label, v, color]) => (
          <Card key={label} className="p-4">
            <div className="text-sm text-slate-500">{label}</div>
            <div className={`text-xl font-bold ${color}`}>{vnd(v)}</div>
          </Card>
        ))}
      </div>
      <p className="text-sm text-slate-500">
        {orders.filter((o) => o.status !== "HUY").length} đơn (đã cọc + hoàn thành) · {mam} mâm · biên lãi {revenue ? Math.round((profit / revenue) * 100) : 0}%
      </p>

      <Card className="p-4"><RevenueChart data={[...rows].sort(([a], [b]) => a.localeCompare(b)).map(([, r]) => r)} /></Card>
    </div>
  );
}
