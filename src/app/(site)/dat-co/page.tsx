import { prisma } from "@/lib/prisma";
import { BookingForm } from "@/components/booking-form";
import { todayStr } from "@/lib/utils";

export const metadata = { title: "Đặt cỗ", description: "Chọn mâm, báo ngày và số mâm, xem giá tạm tính ngay." };

export default async function BookingPage({ searchParams }: { searchParams: Promise<{ mau?: string }> }) {
  const { mau } = await searchParams;
  const [templates, dishes] = await Promise.all([
    prisma.mamTemplate.findMany({ where: { active: true }, include: { dishes: true }, orderBy: { pricePerMam: "asc" } }),
    prisma.dish.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, price: true, category: true } }),
  ]);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 space-y-6">
      <h1 className="font-display text-4xl font-bold">Đặt cỗ</h1>
      <BookingForm
        templates={templates.map((t) => ({ id: t.id, name: t.name, image: t.image, pricePerMam: t.pricePerMam, dishIds: t.dishes.map((d) => d.dishId) }))}
        dishes={dishes}
        defaultTemplate={mau}
        minDate={todayStr()}
      />
    </div>
  );
}
