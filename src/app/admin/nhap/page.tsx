import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { datePresets, fmtDate, toDay, vnd } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Select, Label } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { RangeFilter } from "@/components/range-filter";

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; ncc?: string }> }) {
  const sp = await searchParams;
  const month = datePresets()[2];
  const tu = sp.tu ?? month.tu;
  const den = sp.den ?? month.den;
  const ncc = sp.ncc ?? "";
  const [suppliers, list] = await Promise.all([
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.purchase.findMany({
      where: {
        date: { ...(tu ? { gte: toDay(tu) } : {}), ...(den ? { lte: toDay(den) } : {}) },
        ...(ncc === "le" ? { supplierId: null } : ncc ? { supplierId: ncc } : {}),
      },
      include: { supplier: true, order: { select: { customerName: true } }, lines: { include: { ingredient: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
  ]);
  const total = list.reduce((s, p) => s + p.total, 0);
  const owed = list.reduce((s, p) => s + (p.supplierId ? p.total - p.paidNow : 0), 0);
  // Kèm "cho cỗ ngày / đám" khi khác ngày mua hoặc mua riêng cho đám
  const summary = (p: (typeof list)[number]) => {
    const forDay = p.forDate && p.forDate.getTime() !== p.date.getTime() ? `cho cỗ ${fmtDate(p.forDate)}` : "";
    const tag = [forDay, p.order ? `đám ${p.order.customerName}` : ""].filter(Boolean).join(", ");
    return (tag ? `[${tag}] ` : "") + p.lines.map((l) => l.ingredient.name).join(", ");
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Nhập hàng</h1>
        <div className="flex gap-2">
          <Link href="/admin/di-cho" className={buttonVariants({ variant: "outline" })}>Danh sách đi chợ</Link>
          <Link href="/admin/nhap/moi" className={buttonVariants()}>Tạo phiếu nhập</Link>
        </div>
      </div>
      <RangeFilter tu={tu} den={den} extra={ncc ? { ncc } : {}}>
        <div>
          <Label htmlFor="ncc">Nhà cung cấp</Label>
          <Select id="ncc" name="ncc" defaultValue={ncc}>
            <option value="">Tất cả</option>
            <option value="le">Mua lẻ</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
      </RangeFilter>
      <p className="text-sm text-slate-600">{list.length} phiếu · tổng <b>{vnd(total)}</b> · ghi nợ khi nhập <b className="text-brand-700">{vnd(owed)}</b></p>

      {list.length === 0 && <p className="text-slate-600">Chưa có phiếu nhập trong khoảng này.</p>}
      <ul className="space-y-3 md:hidden">
        {list.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/nhap/${p.id}`} className="block rounded-xl border p-4">
              <span className="flex justify-between gap-2"><b>{p.supplier?.name ?? "Mua lẻ"}</b><span>{fmtDate(p.date)}</span></span>
              <span className="mt-1 block text-sm text-slate-600">{summary(p)}</span>
              <span className="mt-2 flex justify-between text-sm"><b>{vnd(p.total)}</b>{p.total > p.paidNow && <span className="text-brand-700">Nợ {vnd(p.total - p.paidNow)}</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
      {list.length > 0 && (
        <div className="hidden md:block">
          <Table>
            <thead><tr><Th>Ngày</Th><Th>Nhập của</Th><Th>Hàng</Th><Th className="text-right">Tổng</Th><Th className="text-right">Trả ngay</Th><Th className="text-right">Ghi nợ</Th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-leaf-50">
                  <Td className="whitespace-nowrap"><Link href={`/admin/nhap/${p.id}`} className="font-medium text-leaf-700 underline">{fmtDate(p.date)}</Link></Td>
                  <Td className="whitespace-nowrap">{p.supplier?.name ?? "Mua lẻ"}</Td>
                  <Td className="max-w-md text-slate-600">{summary(p)}</Td>
                  <Td className="whitespace-nowrap text-right font-medium">{vnd(p.total)}</Td>
                  <Td className="whitespace-nowrap text-right">{vnd(p.paidNow)}</Td>
                  <Td className="whitespace-nowrap text-right text-brand-700">{p.total > p.paidNow ? vnd(p.total - p.paidNow) : ""}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </div>
  );
}
