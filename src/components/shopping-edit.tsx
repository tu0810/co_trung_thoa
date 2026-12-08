"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ensureFresh } from "@/components/fresh-guard";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { deleteExtra, updateExtra } from "@/app/actions/shopping";
import { deletePurchaseLine, deletePurchaseQuick, updatePurchaseInfo, updatePurchaseLine } from "@/app/actions/purchases";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { cn, fmtDate, num, toDay, vnd } from "@/lib/utils";

type Res = { error?: string; notice?: string };

/** Gọi server action từ nút bấm: khóa nút khi đang gửi, hiện lỗi/ghi chú trả về. */
export function useAct() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<Res>({});
  const run = (act: (fd: FormData) => Promise<Res>, data: Record<string, string>, onOk?: () => void) =>
    start(async () => {
      const fd = new FormData();
      for (const [k, v] of Object.entries(data)) fd.set(k, v);
      try {
        const r = await act(fd);
        setMsg(r);
        if (!r.error) {
          onOk?.();
          ensureFresh();
        }
      } catch {
        setMsg({ error: "Không lưu được, kiểm tra mạng rồi thử lại." });
      }
    });
  return { pending, msg, run };
}

const Msg = ({ m }: { m: Res }) =>
  m.error ? <p role="alert" className="text-sm text-brand-700">{m.error}</p> : m.notice ? <p className="text-sm text-amber-700">{m.notice}</p> : null;

const qtyText = (n: number) => String(n).replace(".", ",");
/** Enter = lưu, Esc = hủy */
const keys = (save: () => void, cancel: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === "Enter") { e.preventDefault(); save(); }
  if (e.key === "Escape") cancel();
};

// ---------- Đồ thêm tay ----------
type Extra = { id: string; name: string; unit: string; quantity: number; price: number };

export function ExtraRow({ e, listId }: { e: Extra; listId: string }) {
  const { pending, msg, run } = useAct();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(e.name);
  const [qty, setQty] = useState(qtyText(e.quantity));
  const [unit, setUnit] = useState(e.unit);
  const [price, setPrice] = useState<number | null>(e.price || null);
  const open = () => { setName(e.name); setQty(qtyText(e.quantity)); setUnit(e.unit); setPrice(e.price || null); setEdit(true); };
  const save = () => run(updateExtra, { id: e.id, name, qty, unit, price: String(price ?? 0) }, () => setEdit(false));
  const del = () => { if (confirm(`Xóa "${e.name}" khỏi danh sách đi chợ?`)) run(deleteExtra, { id: e.id }); };

  return (
    <li className={cn("px-3 py-2 text-sm", pending && "opacity-60")}>
      {edit ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,2fr)_80px_90px_120px_auto]" onKeyDown={keys(save, () => setEdit(false))}>
          <Input value={name} onChange={(x) => setName(x.target.value)} list={listId} aria-label="Tên" className="col-span-2 sm:col-span-1" autoFocus />
          <Input value={qty} onChange={(x) => setQty(x.target.value)} inputMode="decimal" aria-label="Số lượng" className="text-right" />
          <Input value={unit} onChange={(x) => setUnit(x.target.value)} aria-label="Đơn vị" />
          <MoneyInput value={price} onValue={setPrice} placeholder="Giá ước tính" aria-label="Đơn giá ước tính" />
          <div className="flex gap-1">
            <Button type="button" size="sm" onClick={save} disabled={pending}><Check size={14} /> Lưu</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(false)} disabled={pending}>Hủy</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="flex-1">
            <b className="font-medium">{e.name}</b> · {num(e.quantity)} {e.unit}
            {e.price ? <span className="text-slate-500"> · {vnd(e.price)}/{e.unit}</span> : <span className="text-slate-400"> · chưa có giá</span>}
          </span>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={open} disabled={pending} aria-label={`Sửa ${e.name}`}><Pencil size={14} /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-brand-600" onClick={del} disabled={pending} aria-label={`Xóa ${e.name}`}><Trash2 size={14} /></Button>
        </div>
      )}
      <Msg m={msg} />
    </li>
  );
}

// ---------- Phiếu nhập cho cỗ ngày này ----------
export type PLine = { id: string; name: string; unit: string; quantity: number; amount: number; unitPrice: number };
export type PItem = {
  id: string;
  date: string;
  forDate: string;
  orderId: string;
  orderName: string;
  supplier: string;
  total: number;
  paidNow: number;
  hasSupplier: boolean;
  lines: PLine[];
};
type OrderOpt = { id: string; date: string; label: string };

function LineRow({ l }: { l: PLine }) {
  const { pending, msg, run } = useAct();
  const [edit, setEdit] = useState(false);
  const [qty, setQty] = useState(qtyText(l.quantity));
  const [amount, setAmount] = useState<number | null>(l.amount);
  const q = Number(qty.trim().replace(",", ".")) || 0;
  const open = () => { setQty(qtyText(l.quantity)); setAmount(l.amount); setEdit(true); };
  const save = () => run(updatePurchaseLine, { id: l.id, qty, amount: String(amount ?? 0) }, () => setEdit(false));
  const del = () => { if (confirm(`Xóa dòng "${l.name}" khỏi phiếu nhập? Công nợ, sổ quỹ, tồn kho và lãi sẽ tính lại.`)) run(deletePurchaseLine, { id: l.id }); };

  return (
    <li className={cn("px-3 py-2 text-sm", pending && "opacity-60")}>
      {edit ? (
        <div className="flex flex-wrap items-center gap-2" onKeyDown={keys(save, () => setEdit(false))}>
          <span className="min-w-28 flex-1 font-medium">{l.name}</span>
          <Input value={qty} onChange={(x) => setQty(x.target.value)} inputMode="decimal" aria-label={`Số lượng ${l.name}`} className="w-20 text-right" autoFocus />
          <span className="text-slate-600">{l.unit}</span>
          <MoneyInput value={amount} onValue={setAmount} placeholder="Thành tiền" aria-label={`Thành tiền ${l.name}`} className="w-36" />
          <span className="w-28 text-xs text-slate-500">{q > 0 && amount ? `≈ ${vnd(Math.round(amount / q))}/${l.unit}` : ""}</span>
          <Button type="button" size="sm" onClick={save} disabled={pending}><Check size={14} /> Lưu</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(false)} disabled={pending}>Hủy</Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="flex-1"><b className="font-medium">{l.name}</b> · {num(l.quantity)} {l.unit} <span className="text-slate-500">× {vnd(l.unitPrice)}</span></span>
          <span className="font-medium tabular-nums">{vnd(l.amount)}</span>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={open} disabled={pending} aria-label={`Sửa dòng ${l.name}`}><Pencil size={14} /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-brand-600" onClick={del} disabled={pending} aria-label={`Xóa dòng ${l.name}`}><Trash2 size={14} /></Button>
        </div>
      )}
      <Msg m={msg} />
    </li>
  );
}

function PurchaseCard({ p, orders, isAdmin }: { p: PItem; orders: OrderOpt[]; isAdmin: boolean }) {
  const { pending, msg, run } = useAct();
  const [edit, setEdit] = useState(false);
  const [date, setDate] = useState(p.date);
  const [forDate, setForDate] = useState(p.forDate);
  const [orderId, setOrderId] = useState(p.orderId);
  const dayOrders = orders.filter((o) => o.date === forDate);
  const open = () => { setDate(p.date); setForDate(p.forDate); setOrderId(p.orderId); setEdit(true); };
  const save = () => run(updatePurchaseInfo, { id: p.id, date, forDate, orderId }, () => setEdit(false));
  const del = () => { if (confirm(`Xóa cả phiếu nhập ${vnd(p.total)} (${p.supplier})? Công nợ, sổ quỹ, tồn kho và lãi sẽ tính lại.`)) run(deletePurchaseQuick, { id: p.id }); };
  const owe = p.hasSupplier ? p.total - p.paidNow : 0;

  return (
    <div className={cn("rounded-lg border", pending && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-2 border-b bg-slate-50 px-3 py-2 text-sm">
        {edit ? (
          <div className="flex flex-1 flex-wrap items-center gap-2" onKeyDown={keys(save, () => setEdit(false))}>
            <label className="flex items-center gap-1">Mua <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-8 w-40" /></label>
            <label className="flex items-center gap-1">cho cỗ <Input type="date" value={forDate} onChange={(e) => { setForDate(e.target.value); setOrderId(""); }} className="h-8 w-40" /></label>
            <Select value={orderId} onChange={(e) => setOrderId(e.target.value)} className="h-8 w-auto" aria-label="Tính cho đám">
              <option value="">{dayOrders.length > 1 ? `Chia cho ${dayOrders.length} đám trong ngày` : dayOrders.length ? "Đám trong ngày" : "Không gắn đám"}</option>
              {dayOrders.map((o) => <option key={o.id} value={o.id}>Riêng: {o.label}</option>)}
            </Select>
            <Button type="button" size="sm" onClick={save} disabled={pending}><Check size={14} /> Lưu</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(false)} disabled={pending}>Hủy</Button>
          </div>
        ) : (
          <>
            <span className="flex-1">
              <b>{p.supplier}</b> · mua {fmtDate(toDay(p.date))}
              {p.forDate !== p.date && <> · cho cỗ {fmtDate(toDay(p.forDate))}</>}
              {p.orderName ? <> · riêng đám <b>{p.orderName}</b></> : null}
            </span>
            <span className="font-semibold">{vnd(p.total)}</span>
            {owe > 0 && <span className="text-brand-700">nợ {vnd(owe)}</span>}
            <Button type="button" variant="ghost" size="sm" onClick={open} disabled={pending}><Pencil size={14} /> Ngày/đám</Button>
            <Link href={`/admin/nhap/${p.id}`} prefetch={false} className="text-leaf-700 underline">Mở phiếu</Link>
            {isAdmin && <Button type="button" variant="ghost" size="sm" className="text-brand-600" onClick={del} disabled={pending}><X size={14} /> Xóa phiếu</Button>}
          </>
        )}
      </div>
      <div className="px-3"><Msg m={msg} /></div>
      <ul className="divide-y">{p.lines.map((l) => <LineRow key={l.id} l={l} />)}</ul>
    </div>
  );
}

/** Các phiếu nhập "mua cho cỗ ngày" này: sửa/xóa từng dòng, sửa ngày/đám, xóa phiếu ngay tại trang đi chợ */
export function PurchaseDayList({ purchases, orders, isAdmin }: { purchases: PItem[]; orders: OrderOpt[]; isAdmin: boolean }) {
  return (
    <div className="space-y-2">
      {purchases.map((p) => <PurchaseCard key={p.id} p={p} orders={orders} isAdmin={isAdmin} />)}
    </div>
  );
}
