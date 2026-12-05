import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { site } from "@/config/site";
import { services } from "@/config/services";
import { buttonVariants } from "@/components/ui/button";
import { ContactButtons } from "@/components/contact";
import { MamArt } from "@/components/dish-art";
import { TemplateCard } from "@/components/template-card";

const STEPS = [
  ["Chọn mâm", "Lấy mâm mẫu hoặc tự chọn từng món, giá hiện ngay."],
  ["Báo ngày và số mâm", "Điền ngày, địa điểm, số điện thoại."],
  ["Chốt giá, đặt cọc", "Chúng tôi gọi lại để thống nhất món và giá."],
  ["Nấu và bày cỗ", "Chúng tôi đi chợ, nấu, bày cỗ và dọn dẹp sau tiệc."],
];
const h2 = "mb-6 font-display text-3xl font-bold";

export default async function Home() {
  const templates = await prisma.mamTemplate.findMany({
    where: { active: true },
    include: { dishes: { include: { dish: true } } },
    orderBy: { pricePerMam: "asc" },
  });
  return (
    <>
      <section className="overflow-hidden bg-leaf-800 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-[1.1fr_1fr] md:py-14">
          <div>
            <h1 className="font-display text-5xl font-bold leading-[1.1] text-balance md:text-6xl">Nhà có việc, cỗ để chúng tôi nấu</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-leaf-100">Cỗ cưới, cỗ giỗ, tân gia, mừng thọ. Bạn chọn món và báo số mâm, chúng tôi lo từ đi chợ đến dọn dẹp.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/dat-co" className={buttonVariants({ size: "lg" })}>Đặt cỗ</Link>
              <Link href="/mam" className={buttonVariants({ size: "lg", className: "bg-white text-leaf-800 hover:bg-leaf-50" })}>Xem mâm và giá</Link>
            </div>
          </div>
          <MamArt className="mx-auto w-full max-w-[420px]" />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 pt-14">
        <section>
          <h2 className={h2}>Mâm cỗ mẫu</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{templates.map((t) => <TemplateCard key={t.id} t={t} />)}</div>
        </section>

        <section>
          <h2 className={h2}>Đặt cỗ thế nào</h2>
          <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="border-t-2 border-leaf-700 pt-4">
                <div className="font-semibold">{i + 1}. {t}</div>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {services.map((s) => (
            <Link key={s.slug} href={`/dich-vu/${s.slug}`} className="rounded-xl bg-leaf-50 p-6 hover:bg-leaf-100">
              <h2 className="text-xl font-semibold text-leaf-800">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{s.intro}</p>
            </Link>
          ))}
        </section>

        {site.gallery.length > 0 && (
          <section>
            <h2 className={h2}>Tiệc đã làm</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {site.gallery.map((g) => (
                <figure key={g.src}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.src} alt={g.caption} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  <figcaption className="mt-1 text-sm text-slate-600">{g.caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {site.reviews.length > 0 && (
          <section>
            <h2 className={h2}>Khách nói gì</h2>
            <div className="grid gap-6 md:grid-cols-3">
              {site.reviews.map((r) => (
                <blockquote key={r.name + r.event} className="rounded-xl border p-5">
                  <p className="leading-relaxed">{r.text}</p>
                  <footer className="mt-3 text-sm text-slate-500">{r.name}, {r.event}</footer>
                </blockquote>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-wrap items-center justify-between gap-5 rounded-xl border p-6">
          <div>
            <h2 className="text-xl font-semibold">Cần hỏi trước khi đặt?</h2>
            <p className="mt-1 text-sm text-slate-600">Nhận nấu tại {site.areas.join(", ")}.</p>
          </div>
          <ContactButtons />
        </section>
      </div>
    </>
  );
}
