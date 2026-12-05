export const dynamic = "force-dynamic";

import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";

const NAV = [
  ["/admin", "Tổng quan"],
  ["/admin/don", "Đơn hàng"],
  ["/admin/di-cho", "Đi chợ"],
  ["/admin/gia", "Giá nguyên liệu"],
  ["/admin/nguyen-lieu", "Nguyên liệu"],
  ["/admin/mon", "Món ăn"],
  ["/admin/mam", "Mâm mẫu"],
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b bg-slate-900 text-slate-100 md:w-56 md:border-b-0 print:hidden">
        <div className="p-4 text-lg font-bold text-amber-400">Quản trị cỗ</div>
        <nav className="flex flex-wrap gap-1 px-2 pb-3 md:flex-col">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="rounded px-3 py-2 text-sm hover:bg-slate-800">{label}</Link>
          ))}
          <Link href="/" className="rounded px-3 py-2 text-sm text-slate-400 hover:bg-slate-800">← Về trang web</Link>
          <SignOutButton className="rounded px-3 py-2 text-left text-sm text-slate-400 hover:bg-slate-800" />
        </nav>
      </aside>
      <main className="flex-1 overflow-x-auto p-4 md:p-8">{children}</main>
    </div>
  );
}
