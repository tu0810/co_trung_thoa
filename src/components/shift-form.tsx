import { addShifts } from "@/app/actions/costs";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { fmtDate, todayStr, vnd } from "@/lib/utils";

type W = { id: string; name: string; dailyRate: number };
type O = { id: string; customerName: string; eventDate: Date; mamCount: number };

/** Chấm công nhiều thợ một lúc. Có `orderId` thì gắn sẵn vào cỗ đó. */
export function ShiftForm({ workers, orders, orderId, resetKey }: { workers: W[]; orders?: O[]; orderId?: string; resetKey: number }) {
  if (!workers.length) return <p className="text-sm text-slate-600">Chưa có thợ nào. Thêm thợ ở trang Nhân công.</p>;
  return (
    <form key={resetKey} action={addShifts} className="space-y-3">
      {orderId ? <input type="hidden" name="orderId" value={orderId} /> : null}
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">Thợ làm buổi này</legend>
        <div className="flex flex-wrap gap-2">
          {workers.map((w) => (
            <label key={w.id} className="flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm has-checked:border-leaf-700 has-checked:bg-leaf-50">
              <input type="checkbox" name="workerId" value={w.id} className="accent-leaf-700" /> {w.name} <span className="text-slate-500">{vnd(w.dailyRate)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_150px_160px_auto] sm:items-end">
        {orders ? (
          <div className="col-span-2 sm:col-span-1">
            <Label htmlFor="orderId">Cỗ</Label>
            <Select id="orderId" name="orderId" defaultValue="">
              <option value="">Không gắn cỗ (việc chung)</option>
              {orders.map((o) => <option key={o.id} value={o.id}>{fmtDate(o.eventDate)} · {o.customerName} · {o.mamCount} mâm</option>)}
            </Select>
          </div>
        ) : <div />}
        <div><Label htmlFor="sdate">Ngày</Label><Input id="sdate" type="date" name="date" defaultValue={orderId ? "" : todayStr()} /></div>
        <div><Label htmlFor="samount">Tiền công mỗi người</Label><MoneyInput id="samount" name="amount" placeholder="Theo từng thợ" /></div>
        <Button>Chấm công</Button>
      </div>
      <p className="text-xs text-slate-500">Bỏ trống ngày thì lấy ngày của cỗ. Bỏ trống tiền công thì lấy tiền công mặc định của từng thợ.</p>
    </form>
  );
}
