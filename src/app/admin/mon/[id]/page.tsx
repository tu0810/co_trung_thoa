import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { latestPrices, wasteFactor } from "@/lib/cost";
import { saveDish, deleteDish } from "@/app/actions/admin";
import { Card } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { RecipeEditor } from "@/components/recipe-editor";

export default async function DishEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "moi";
  const dish = isNew ? null : await prisma.dish.findUnique({ where: { id }, include: { ingredients: true } });
  if (!isNew && !dish) notFound();
  const [ingredients, prices] = await Promise.all([prisma.ingredient.findMany({ orderBy: { name: "asc" } }), latestPrices()]);

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{isNew ? "Thêm món" : `Sửa món: ${dish!.name}`}</h1>
      <form action={saveDish} className="space-y-4">
        <input type="hidden" name="id" value={dish?.id ?? ""} />
        <Card className="grid gap-4 p-4 sm:grid-cols-2">
          <div><Label>Tên món *</Label><Input name="name" defaultValue={dish?.name} required /></div>
          <div><Label>Nhóm</Label><Input name="category" defaultValue={dish?.category ?? ""} placeholder="Món chính, Canh, Xôi..." /></div>
          <div><Label>Giá bán tham khảo / mâm</Label><MoneyInput name="price" defaultValue={dish?.price} /></div>
          <div>
            <Label>Ảnh</Label>
            <div className="flex items-center gap-2">
              <DishImage src={dish?.image} alt={dish?.name ?? "?"} className="h-10 w-10 rounded text-sm" />
              <Input name="image" type="file" accept="image/*" />
            </div>
          </div>
          <div className="sm:col-span-2"><Label>Mô tả</Label><Textarea name="description" defaultValue={dish?.description ?? ""} /></div>
        </Card>
        <Card className="space-y-2 p-4">
          <div className="font-semibold">Định mức nguyên liệu cho 1 mâm</div>
          <RecipeEditor
            ingredients={ingredients.map((i) => ({ ...i, price: (prices.get(i.id) ?? 0) * wasteFactor(i.wastePct) }))}
            initial={dish?.ingredients.map((r) => ({ ingId: r.ingredientId, qty: r.quantity })) ?? []}
          />
        </Card>
        <Button size="lg">Lưu món</Button>
      </form>
      {dish && (
        <form action={deleteDish}>
          <input type="hidden" name="id" value={dish.id} />
          <ConfirmButton message="Xóa hẳn món này?" variant="ghost" className="text-brand-600">Xóa món này</ConfirmButton>
        </form>
      )}
    </div>
  );
}
