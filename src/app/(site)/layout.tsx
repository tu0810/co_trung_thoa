export const dynamic = "force-dynamic";

import Link from "next/link";
import { getSession } from "@/lib/auth";
import { site } from "@/config/site";
import { services } from "@/config/services";
import { buttonVariants } from "@/components/ui/button";
import { MobileContactBar } from "@/components/contact";
import { SignOutButton } from "@/components/sign-out-button";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-5 px-4">
          <Link href="/" className="whitespace-nowrap font-display text-2xl font-bold text-brand-700">{site.name}</Link>
          <nav className="flex flex-1 justify-end gap-5 text-sm font-medium md:justify-start">
            <Link href="/mam" className="whitespace-nowrap hover:text-leaf-700">Mâm cỗ</Link>
            <Link href="/mon" className="whitespace-nowrap hover:text-leaf-700">Món ăn</Link>
            {services.map((x) => <Link key={x.slug} href={`/dich-vu/${x.slug}`} className="hidden whitespace-nowrap hover:text-leaf-700 md:block">{x.name}</Link>)}
          </nav>
          {s?.user.role === "ADMIN" && <Link href="/admin" className="whitespace-nowrap text-sm font-medium text-leaf-700">Quản trị</Link>}
          {site.phone && <a href={`tel:${site.phone}`} className="hidden whitespace-nowrap text-sm font-semibold md:block">{site.phone}</a>}
          <Link href="/dat-co" className={buttonVariants({ className: "hidden md:inline-flex" })}>Đặt cỗ</Link>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-16 bg-leaf-900 text-leaf-100">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3">
          <div className="space-y-2">
            <div className="font-display text-2xl font-bold text-white">{site.name}</div>
            <p>Nhận nấu cỗ tại {site.areas.join(", ")}.</p>
            {site.address && <p>{site.address}</p>}
            {site.phone && <a href={`tel:${site.phone}`} className="block font-semibold text-white">{site.phone}</a>}
          </div>
          <div className="flex flex-col gap-2">
            <Link href="/mam" className="hover:text-white">Mâm cỗ</Link>
            <Link href="/mon" className="hover:text-white">Món ăn</Link>
            {services.map((x) => <Link key={x.slug} href={`/dich-vu/${x.slug}`} className="hover:text-white">{x.name}</Link>)}
          </div>
          <div className="flex flex-col items-start gap-2">
            <Link href="/dat-co" className="hover:text-white">Đặt cỗ</Link>
            {s ? <><span>{s.user.name}</span><SignOutButton className="cursor-pointer hover:text-white" /></> : <Link href="/dang-nhap" className="hover:text-white">Đăng nhập</Link>}
          </div>
        </div>
      </footer>
      <MobileContactBar />
    </>
  );
}
