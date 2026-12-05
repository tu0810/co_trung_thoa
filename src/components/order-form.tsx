"use client";
import { useState } from "react";
import { createOrder } from "@/app/actions/admin";
import { DishPicker } from "@/components/dish-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { vnd } from "@/lib/utils";

type Tpl = { id: string; name: string; pricePerMam: number; dishIds: string[] };

export function OrderForm({ templates, dishes, date }: { templates: Tpl[]; dishes: React.ComponentProps<typeof DishPicker>["dishes"]; date: string }) {
  const [tplId, setTplId] = useState("");
  const [price, setPrice] = useState(0);
  const [mam, setMam] = useState(10);
  const tpl = templates.find((t) => t.id === tplId);
  return (
    <form action={createOrder} className="space-y-5">
      <Card className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div><Label htmlFor="customerName">Tên khách</Label><Input id="customerName" name="customerName" required /></div>
        <div><Label htmlFor="phone">Số điện thoại</Label><Input id="phone" name="phone" type="tel" required /></div>
        <div className="grid grid-cols-[1fr_120px] gap-2"><div><Label htmlFor="eventDate">Ngày tổ chức</Label><Input id="eventDate" type="date" name="eventDate" defaultValue={date} required /></div><div><Label htmlFor="eventTime">Giờ ăn</Label><Input id="eventTime" type="time" name="eventTime" /></div></div>
        <div className="sm:col-span-2 lg:col-span-3"><Label htmlFor="location">Địa điểm</Label><Input id="location" name="location" required /></div>
        <div>
          <Label htmlFor="templateId">Mâm mẫu</Label>
          <Select id="templateId" name="templateId" value={tplId} onChange={(e) => { setTplId(e.target.value); setPrice(templates.find((t) => t.id === e.target.value)?.pricePerMam ?? price); }}>
            <option value="">Tự chọn món</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </div>
        <div><Label htmlFor="mamCount">Số mâm</Label><Input id="mamCount" type="number" name="mamCount" min={1} value={mam || ""} onChange={(e) => setMam(Number(e.target.value))} required /></div>
        <div><Label htmlFor="pricePerMam">Giá một mâm</Label><MoneyInput id="pricePerMam" name="pricePerMam" value={price || null} onValue={(n) => setPrice(n ?? 0)} required /></div>
        <div>
          <Label htmlFor="status">Trạng thái</Label>
          <Select id="status" name="status" defaultValue="BAO_GIA"><option value="BAO_GIA">Báo giá</option><option value="DA_COC">Đã cọc</option></Select>
        </div>
        <div><Label htmlFor="deposit">Tiền cọc đã nhận</Label><MoneyInput id="deposit" name="deposit" placeholder="0" /></div>
        <div className="self-end pb-1">Tổng: <b className="text-lg">{vnd(price * mam)}</b></div>
        <div className="sm:col-span-2 lg:col-span-3"><Label htmlFor="note">Ghi chú</Label><Textarea id="note" name="note" /></div>
      </Card>
      <Card className="space-y-3 p-4">
        <div className="font-semibold">Món trong mâm</div>
        <DishPicker key={tplId} dishes={dishes} initial={tpl?.dishIds ?? []} />
      </Card>
      <Button size="lg">Tạo đơn</Button>
    </form>
  );
}
