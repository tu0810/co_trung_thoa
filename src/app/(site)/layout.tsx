export const dynamic = "force-dynamic";

import Link from "next/link";
import { getSession } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  return (
    <>
      <header className="sticky top-0 z-10 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="text-xl font-bold text-red-700">Cỗ Vĩnh Ninh</Link>
          <nav className="flex flex-1 gap-4 text-sm">
            <Link href="/mon" className="hover:text-red-700">Món ăn</Link>
            <Link href="/mam" className="hover:text-red-700">Mâm cỗ mẫu</Link>
            <Link href="/dat-co" className="font-semibold text-red-700">Đặt cỗ</Link>
          </nav>
          <div className="flex gap-3 text-sm">
            {s ? (
              <>
                {s.user.role === "ADMIN" && <Link href="/admin" className="font-medium text-amber-700">Quản trị</Link>}
                <span className="text-slate-500">{s.user.name}</span>
                <SignOutButton className="hover:text-red-700" />
              </>
            ) : (
              <Link href="/dang-nhap" className="hover:text-red-700">Đăng nhập</Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <footer className="border-t py-6 text-center text-sm text-slate-500">
        Cỗ Vĩnh Ninh · Nấu cỗ trọn gói theo mâm
      </footer>
    </>
  );
}
