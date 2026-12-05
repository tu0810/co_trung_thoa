"use client";
import { useActionState, useRef, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { createBooking } from "@/app/actions/booking";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { DishImage } from "@/components/ui/dish-image";
import { cn, vnd } from "@/lib/utils";

type Dish = { id: string; name: string; price: number; category: string | null };
type Tpl = { id: string; name: string; image: string | null; pricePerMam: number; dishIds: string[] };
const STEPS = ["Chọn mâm", "Ngày và số mâm", "Liên hệ"];

export function BookingForm({ templates, dishes, defaultTemplate, minDate }: { templates: Tpl[]; dishes: Dish[]; defaultTemplate?: string; minDate: string }) {
  const [state, action, pending] = useActionState(createBooking, {});
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"template" | "custom">("template");
  const [tplId, setTplId] = useState(templates.find((t) => t.id === defaultTemplate)?.id ?? templates[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [mam, setMam] = useState(10);
  // Giữ giá trị trong state để không mất khi server báo lỗi
  const [v, setV] = useState({ eventDate: "", eventTime: "", location: "", note: "", customerName: "", phone: "" });
  const bind = (name: keyof typeof v) => ({ name, value: v[name], onChange: (e: { target: { value: string } }) => setV((o) => ({ ...o, [name]: e.target.value })) });
  const form = useRef<HTMLFormElement>(null);
  const [openedAt] = useState(() => Date.now());

  const tpl = templates.find((t) => t.id === tplId);
  const name = (id: string) => dishes.find((d) => d.id === id)?.name ?? "";
  const pricePerMam = mode === "template" ? tpl?.pricePerMam ?? 0 : dishes.filter((d) => picked.includes(d.id)).reduce((s, d) => s + d.price, 0);
  const total = pricePerMam * (mam || 0);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  // Bắt đầu tự chọn từ món của mâm mẫu đang chọn cho nhanh
  const switchCustom = () => { setMode("custom"); if (!picked.length && tpl) setPicked(tpl.dishIds); };
  const categories = [...new Set(dishes.map((d) => d.category ?? "Khác"))];

  const go = (n: number) => {
    if (n > step) {
      const fields = form.current?.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] :is(input, textarea)`) ?? [];
      const bad = [...fields].find((i) => !i.checkValidity());
      if (bad) return void bad.reportValidity();
    }
    setStep(n);
    form.current?.scrollIntoView({ block: "start" });
  };

  const buttons = (
    <div className="flex gap-2">
      {step > 0 && <Button type="button" variant="outline" size="lg" onClick={() => go(step - 1)}>Quay lại</Button>}
      {step < 2 ? (
        <Button key="next" type="button" size="lg" className="flex-1" disabled={pricePerMam === 0} onClick={() => go(step + 1)}>Tiếp tục</Button>
      ) : (
        <Button key="send" type="submit" size="lg" className="flex-1" disabled={pending}>{pending ? "Đang gửi..." : "Gửi yêu cầu"}</Button>
      )}
    </div>
  );

  return (
    <form ref={form} action={action} className="grid scroll-mt-20 gap-8 lg:grid-cols-[1fr_320px]">
      <div>
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="ts" value={openedAt} />
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <ol className="mb-6 flex gap-2 text-sm">
          {STEPS.map((s, i) => (
            <li key={s} className={cn("flex-1 border-t-4 pt-2", i <= step ? "border-leaf-700 font-semibold" : "text-slate-500")} aria-current={i === step ? "step" : undefined}>
              {i + 1}. {s}
            </li>
          ))}
        </ol>

        <div data-step="0" hidden={step !== 0} className="space-y-4">
          <div className="inline-flex rounded-lg border p-1">
            {([["template", "Mâm mẫu", () => setMode("template")], ["custom", "Tự chọn món", switchCustom]] as const).map(([m, l, f]) => (
              <button key={m} type="button" onClick={f} aria-pressed={mode === m} className={cn("h-10 cursor-pointer rounded-md px-4 text-sm font-medium", mode === m && "bg-leaf-700 text-white")}>{l}</button>
            ))}
          </div>
          {mode === "template" ? (
            <div className="grid gap-3">
              {templates.map((t) => (
                <label key={t.id} className={cn("flex cursor-pointer items-center gap-4 rounded-xl border-2 p-3 has-focus-visible:outline-2", t.id === tplId && "border-leaf-700 bg-leaf-50")}>
                  <input type="radio" name="templateId" value={t.id} checked={t.id === tplId} onChange={() => setTplId(t.id)} className="sr-only" />
                  <DishImage src={t.image} alt={t.name} dishes={t.dishIds.map(name)} className="h-24 w-24 shrink-0 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t.name}</span>
                    <span className="block font-bold text-brand-700">{vnd(t.pricePerMam)} / mâm</span>
                    <span className="mt-1 block text-sm text-slate-600">{t.dishIds.map(name).join(", ")}</span>
                  </span>
                  {t.id === tplId && <Check className="shrink-0 text-leaf-700" />}
                </label>
              ))}
            </div>
          ) : (
            categories.map((c) => (
              <div key={c}>
                <div className="mb-2 font-semibold">{c}</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {dishes.filter((d) => (d.category ?? "Khác") === c).map((d) => (
                    <label key={d.id} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm", picked.includes(d.id) && "border-leaf-700 bg-leaf-50")}>
                      <input type="checkbox" name="dishIds" value={d.id} checked={picked.includes(d.id)} onChange={() => toggle(d.id)} className="h-4 w-4 accent-leaf-700" />
                      <span className="flex-1">{d.name}</span>
                      <span className="whitespace-nowrap text-slate-600">{vnd(d.price)}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div data-step="1" hidden={step !== 1} className="max-w-xl space-y-5">
          <div>
            <Label htmlFor="mam">Số mâm</Label>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" className="h-11 w-11 px-0" aria-label="Bớt một mâm" onClick={() => setMam(Math.max(1, mam - 1))}><Minus size={18} /></Button>
              <Input id="mam" type="number" name="mamCount" min={1} step={1} value={mam || ""} onChange={(e) => setMam(Number(e.target.value))} required className="h-11 w-24 text-center text-lg font-semibold" />
              <Button type="button" variant="outline" className="h-11 w-11 px-0" aria-label="Thêm một mâm" onClick={() => setMam(mam + 1)}><Plus size={18} /></Button>
            </div>
          </div>
          <div className="grid grid-cols-[1fr_140px] gap-3">
            <div><Label htmlFor="eventDate">Ngày tổ chức</Label><Input id="eventDate" type="date" min={minDate} required className="h-11" {...bind("eventDate")} /></div>
            <div><Label htmlFor="eventTime">Giờ ăn</Label><Input id="eventTime" type="time" className="h-11" {...bind("eventTime")} /></div>
          </div>
          <div><Label htmlFor="location">Địa điểm</Label><Input id="location" required placeholder="Số nhà, thôn, xã" className="h-11" {...bind("location")} /></div>
          <div><Label htmlFor="note">Ghi chú (không bắt buộc)</Label><Textarea id="note" placeholder="Món kiêng, giờ cúng, yêu cầu riêng" {...bind("note")} /></div>
        </div>

        <div data-step="2" hidden={step !== 2} className="max-w-xl space-y-5">
          <div><Label htmlFor="customerName">Họ tên</Label><Input id="customerName" autoComplete="name" required className="h-11" {...bind("customerName")} /></div>
          <div><Label htmlFor="phone">Số điện thoại</Label><Input id="phone" type="tel" autoComplete="tel" required placeholder="09xx xxx xxx" className="h-11" {...bind("phone")} /></div>
          <p className="text-sm text-slate-600">Chúng tôi gọi số này để chốt món, giá và tiền cọc.</p>
        </div>
        {state.error && <p role="alert" className="mt-4 max-w-xl rounded-md bg-brand-50 p-3 text-sm text-brand-800">{state.error}</p>}
      </div>

      <aside className="hidden h-fit space-y-3 rounded-xl border p-5 lg:sticky lg:top-24 lg:block">
        <div className="font-semibold">{mode === "template" ? tpl?.name : `Mâm tự chọn, ${picked.length} món`}</div>
        <div className="flex justify-between text-sm"><span>Giá một mâm</span><span>{vnd(pricePerMam)}</span></div>
        <div className="flex justify-between text-sm"><span>Số mâm</span><span>{mam || 0}</span></div>
        <div className="flex items-baseline justify-between border-t pt-3"><span>Tạm tính</span><b className="text-xl text-brand-700">{vnd(total)}</b></div>
        {buttons}
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-20 space-y-2 border-t bg-white p-3 lg:hidden">
        <div className="flex items-baseline justify-between text-sm"><span>Tạm tính {mam || 0} mâm</span><b className="text-lg text-brand-700">{vnd(total)}</b></div>
        {buttons}
      </div>
    </form>
  );
}
