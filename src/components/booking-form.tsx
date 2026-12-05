"use client";
import { useActionState, useState } from "react";
import { createBooking } from "@/app/actions/booking";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { cn, vnd } from "@/lib/utils";

type Dish = { id: string; name: string; price: number; category: string | null };
type Tpl = { id: string; name: string; pricePerMam: number; dishIds: string[] };

export function BookingForm({ templates, dishes, defaultTemplate, minDate }: { templates: Tpl[]; dishes: Dish[]; defaultTemplate?: string; minDate: string }) {
  const [state, action, pending] = useActionState(createBooking, {});
  const [mode, setMode] = useState<"template" | "custom">("template");
  const [tplId, setTplId] = useState(defaultTemplate ?? templates[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [mam, setMam] = useState(10);

  const tpl = templates.find((t) => t.id === tplId);
  const pricePerMam = mode === "template" ? tpl?.pricePerMam ?? 0 : dishes.filter((d) => picked.includes(d.id)).reduce((s, d) => s + d.price, 0);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  // Bắt đầu tự mix từ món của mâm mẫu đang chọn cho nhanh
  const switchCustom = () => { setMode("custom"); if (!picked.length && tpl) setPicked(tpl.dishIds); };

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-3">
      <input type="hidden" name="mode" value={mode} />
      <div className="space-y-4 lg:col-span-2">
        <div className="flex gap-2">
          <Button type="button" variant={mode === "template" ? "default" : "outline"} onClick={() => setMode("template")}>Chọn mâm mẫu</Button>
          <Button type="button" variant={mode === "custom" ? "default" : "outline"} onClick={switchCustom}>Tự chọn món</Button>
        </div>

        {mode === "template" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {templates.map((t) => (
              <label key={t.id} className={cn("cursor-pointer rounded-lg border bg-white p-3", t.id === tplId && "border-red-600 ring-2 ring-red-100")}>
                <input type="radio" name="templateId" value={t.id} checked={t.id === tplId} onChange={() => setTplId(t.id)} className="mr-2" />
                <span className="font-medium">{t.name}</span>
                <div className="text-sm font-semibold text-red-700">{vnd(t.pricePerMam)} / mâm</div>
                <div className="text-xs text-slate-500">
                  {t.dishIds.map((id) => dishes.find((d) => d.id === id)?.name).join(" · ")}
                </div>
              </label>
            ))}
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {dishes.map((d) => (
              <label key={d.id} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border bg-white p-2 text-sm", picked.includes(d.id) && "border-red-600 bg-red-50")}>
                <input type="checkbox" name="dishIds" value={d.id} checked={picked.includes(d.id)} onChange={() => toggle(d.id)} />
                <span className="flex-1">{d.name} <span className="text-xs text-slate-400">({d.category})</span></span>
                <span className="text-red-700">{vnd(d.price)}</span>
              </label>
            ))}
          </div>
        )}

        <Card className="grid gap-4 p-4 sm:grid-cols-2">
          <div><Label>Họ tên *</Label><Input name="customerName" required /></div>
          <div><Label>Số điện thoại *</Label><Input name="phone" required inputMode="tel" placeholder="09xxxxxxxx" /></div>
          <div><Label>Ngày tổ chức *</Label><Input type="date" name="eventDate" min={minDate} required /></div>
          <div><Label>Số mâm *</Label><Input type="number" name="mamCount" min={1} value={mam} onChange={(e) => setMam(Number(e.target.value))} required /></div>
          <div className="sm:col-span-2"><Label>Địa điểm *</Label><Input name="location" required /></div>
          <div className="sm:col-span-2"><Label>Ghi chú</Label><Textarea name="note" placeholder="Giờ ăn, yêu cầu riêng..." /></div>
        </Card>
      </div>

      <Card className="h-fit space-y-3 p-4 lg:sticky lg:top-20">
        <div className="text-lg font-semibold">Tạm tính</div>
        <div className="flex justify-between text-sm"><span>Giá / mâm</span><b>{vnd(pricePerMam)}</b></div>
        <div className="flex justify-between text-sm"><span>Số mâm</span><b>{mam || 0}</b></div>
        <div className="flex justify-between border-t pt-2 text-lg"><span>Tổng</span><b className="text-red-700">{vnd(pricePerMam * (mam || 0))}</b></div>
        <p className="text-xs text-slate-500">Giá chính thức sẽ được xác nhận khi chúng tôi gọi lại báo giá.</p>
        {state.error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
        <Button className="w-full" size="lg" disabled={pending}>{pending ? "Đang gửi..." : "Gửi yêu cầu đặt cỗ"}</Button>
      </Card>
    </form>
  );
}
