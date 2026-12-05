import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { buttonVariants } from "@/components/ui/button";
import { TemplateCard } from "@/components/template-card";

export default async function Home() {
  const templates = await prisma.mamTemplate.findMany({
    where: { active: true },
    include: { dishes: { include: { dish: true } } },
    orderBy: { pricePerMam: "asc" },
  });
  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-gradient-to-br from-red-700 to-amber-600 px-8 py-14 text-white">
        <h1 className="text-3xl font-bold md:text-4xl">Nấu cỗ trọn gói theo mâm</h1>
        <p className="mt-3 max-w-xl text-white/90">
          Cỗ cưới, cỗ giỗ, tân gia, mừng thọ... Chọn mâm mẫu hoặc tự chọn món, báo số mâm, chúng tôi lo từ đi chợ đến dọn dẹp.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/dat-co" className={buttonVariants({ size: "lg", className: "bg-white text-red-700 hover:bg-amber-50" })}>Đặt cỗ ngay</Link>
          <Link href="/mon" className={buttonVariants({ size: "lg", variant: "outline", className: "border-white bg-transparent text-white hover:bg-white/10" })}>Xem thực đơn</Link>
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-2xl font-bold">Mâm cỗ mẫu</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => <TemplateCard key={t.id} t={t} />)}
        </div>
      </section>
    </div>
  );
}
