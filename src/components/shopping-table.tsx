"use client";
import { useState } from "react";
import { Check, Pencil, RotateCcw } from "lucide-react";
import { saveAdjust } from "@/app/actions/shopping";
import { useAct } from "@/components/shopping-edit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Table, Td, Th } from "@/components/ui/table";
import { cn, num, vnd } from "@/lib/utils";
import type { ShopRow } from "@/lib/shopping";

const qtyText = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Bảng đi chợ: chỉnh tay số mua, đơn giá, bỏ dòng, ghi chú ngay trên bảng (lưu theo ngày) trước khi tạo phiếu nhập */
export function ShoppingTable({ date, rows, total, buyTotal }: { date: string; rows: ShopRow[]; total: number; buyTotal: number }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>#</Th><Th>Nguyên liệu</Th><Th className="text-right">Cần</Th><Th className="text-right print:hidden">Tồn kho</Th><Th className="text-right print:hidden">Đã nhập</Th>
          <Th className="text-right">Cần mua</Th><Th>Đơn vị</Th><Th className="text-right">Đơn giá</Th><Th className="text-right">Thành tiền</Th>
          <Th className="print:hidden" /><Th className="hidden print:table-cell">✓</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => <Row key={r.key} r={r} idx={i} date={date} />)}
        <tr>
          <Td colSpan={8} className="text-right font-semibold print:hidden">Tiền cần mang đi chợ (ước tính)</Td>
          <Td colSpan={6} className="hidden text-right font-semibold print:table-cell">Tiền cần mang đi chợ (ước tính)</Td>
          <Td className="text-right text-lg font-bold text-amber-700">{vnd(buyTotal)}</Td>
          <Td className="print:hidden" />
        </tr>
        <tr className="print:hidden">
          <Td colSpan={8} className="text-right text-sm text-slate-500">Tiền hàng theo định mức (kể cả phần đã có trong kho, đã nhập)</Td>
          <Td className="text-right text-sm text-slate-500">{vnd(total)}</Td>
          <Td />
        </tr>
      </tbody>
    </Table>
  );
}

function Row({ r, idx, date }: { r: ShopRow; idx: number; date: string }) {
  const { pending, msg, run } = useAct();
  const [edit, setEdit] = useState(false);
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState<number | null>(null);
  const [skip, setSkip] = useState(false);
  const [note, setNote] = useState("");
  const auto = Math.max(0, Math.round(r.missing * 100) / 100);
  const open = () => { setQty(qtyText(r.buy)); setPrice(r.price || null); setSkip(r.skip); setNote(r.note); setEdit(true); };
  const send = (d: { qty: string; price: string; skip: boolean; note: string }) =>
    run(saveAdjust, { date, key: r.key, name: r.name, qty: d.qty, price: d.price, skip: d.skip ? "1" : "", note: d.note }, () => setEdit(false));
  // Ô giữ nguyên số tự tính thì gửi trống để sau này số tự tính đổi (thêm đơn, nhập hàng) vẫn cập nhật theo
  const save = () => send({ qty: qty.trim() === qtyText(auto) ? "" : qty, price: price == null || price === r.autoPrice ? "" : String(price), skip, note });
  const reset = () => send({ qty: "", price: "", skip: false, note: "" });
  const done = !r.skip && r.buy <= 0.0001;
  const q = Number(qty.replace(",", ".")) || 0;

  if (edit)
    return (
      <tr className={cn("bg-amber-50/60", pending && "opacity-60")} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") setEdit(false); }}>
        <Td>{idx + 1}</Td>
        <Td className="font-medium">
          {r.name}
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú (mua ở đâu, loại nào...)" aria-label={`Ghi chú ${r.name}`} className="mt-1 h-8 text-sm font-normal" />
          {msg.error && <p role="alert" className="mt-1 text-sm font-normal text-brand-700">{msg.error}</p>}
        </Td>
        <Td className="text-right">{num(r.need + r.extra)}</Td>
        <Td className="text-right text-slate-600">{r.stock != null ? num(r.stock) : ""}</Td>
        <Td className="text-right text-leaf-700">{r.bought ? num(r.bought) : ""}</Td>
        <Td className="text-right">
          <Input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" aria-label={`Số mua ${r.name}`} className="ml-auto h-8 w-20 text-right" autoFocus />
          <div className="mt-1 text-xs text-slate-500">tự tính {num(auto)}</div>
        </Td>
        <Td>{r.unit}</Td>
        <Td className="text-right"><MoneyInput value={price} onValue={setPrice} placeholder="Đơn giá" aria-label={`Đơn giá ${r.name}`} className="ml-auto w-32" /></Td>
        <Td className="text-right">
          {skip ? <span className="text-slate-400">0 đ</span> : vnd(Math.round(q * (price ?? 0)))}
          <label className="mt-1 flex items-center justify-end gap-1 text-xs text-slate-600"><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Không mua</label>
        </Td>
        <Td className="whitespace-nowrap">
          <Button type="button" size="sm" onClick={save} disabled={pending}><Check size={14} /> Lưu</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(false)} disabled={pending}>Hủy</Button>
        </Td>
      </tr>
    );

  return (
    <tr className={cn((done || r.skip) && "text-slate-400", pending && "opacity-60")}>
      <Td>{idx + 1}</Td>
      <Td className="font-medium">
        <span className={cn(r.skip && "line-through")}>{r.name}</span>
        {r.extra > 0 && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs font-normal text-amber-800">{r.need > 0 ? `+${num(r.extra)} thêm` : "thêm"}</span>}
        {r.adjusted && <span className="ml-2 rounded bg-sky-100 px-1.5 text-xs font-normal text-sky-800">đã chỉnh</span>}
        {r.skip && <span className="ml-2 rounded bg-slate-100 px-1.5 text-xs font-normal text-slate-600">không mua</span>}
        {r.note && <div className="text-xs font-normal text-slate-600">📝 {r.note}</div>}
        {msg.error && <p role="alert" className="text-sm font-normal text-brand-700">{msg.error}</p>}
      </Td>
      <Td className="text-right">{num(r.need + r.extra)}</Td>
      <Td className="text-right text-slate-600 print:hidden">{r.stock != null ? num(r.stock) : ""}</Td>
      <Td className="text-right text-leaf-700 print:hidden">{r.bought ? num(r.bought) : ""}</Td>
      <Td className="text-right font-semibold">
        {r.skip ? "—" : done ? "✓" : num(r.buy)}
        {r.adjusted && !r.skip && Math.abs(r.buy - auto) > 0.0001 && <div className="text-xs font-normal text-slate-500 print:hidden">tự tính {num(auto)}</div>}
      </Td>
      <Td>{r.unit}</Td>
      <Td className="text-right">{r.price ? vnd(r.price) : <span className="text-brand-600">chưa có giá</span>}</Td>
      <Td className="text-right">{vnd(r.buyTotal)}</Td>
      <Td className="whitespace-nowrap print:hidden">
        <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={open} disabled={pending} aria-label={`Chỉnh ${r.name}`}><Pencil size={14} /></Button>
        {(r.adjusted || r.skip || r.note) && (
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={reset} disabled={pending} aria-label={`Khôi phục số tự tính ${r.name}`} title="Khôi phục số tự tính"><RotateCcw size={14} /></Button>
        )}
      </Td>
      <Td className="hidden print:table-cell">☐</Td>
    </tr>
  );
}
