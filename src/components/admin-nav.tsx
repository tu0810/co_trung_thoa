"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChartColumn, Carrot, CalendarDays, ChefHat, ClipboardList, ExternalLink, House, Menu, PackagePlus, Printer, Receipt, ShoppingBasket, Store, Tags, Users, Utensils, Warehouse, UserCog, History, DatabaseBackup, KeyRound, Contact, Wallet } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { staffAllowed } from "@/lib/roles";
import { cn } from "@/lib/utils";

const NAV = [
  ["/admin", "Hôm nay", House],
  ["/admin/don", "Đơn hàng", ClipboardList],
  ["/admin/lich", "Lịch cỗ", CalendarDays],
  ["/admin/di-cho", "Đi chợ", ShoppingBasket],
  ["/admin/bao-cao", "Báo cáo", ChartColumn],
  ["/admin/so-quy", "Sổ quỹ", Wallet],
  ["/admin/khach", "Khách hàng", Contact],
  ["/admin/phieu-bep", "Phiếu bếp, giao", Printer],
  ["/admin/nhap", "Nhập hàng", PackagePlus],
  ["/admin/nha-cung-cap", "Nhà cung cấp", Store],
  ["/admin/gia", "Bảng giá", Tags],
  ["/admin/chi-phi", "Chi phí chung", Receipt],
  ["/admin/nhan-cong", "Nhân công", Users],
  ["/admin/ton-kho", "Tồn kho", Warehouse],
  ["/admin/nguyen-lieu", "Nguyên liệu", Carrot],
  ["/admin/mon", "Món ăn", Utensils],
  ["/admin/mam", "Mâm mẫu", ChefHat],
  ["/admin/tai-khoan", "Tài khoản", UserCog],
  ["/admin/nhat-ky", "Nhật ký", History],
  ["/admin/sao-luu", "Sao lưu", DatabaseBackup],
  ["/admin/tai-khoan/mat-khau", "Đổi mật khẩu", KeyRound],
] as const;

export function AdminNav({ name, newOrders, role }: { name: string; newOrders: number; role: string }) {
  // Nhân viên chỉ thấy trang được phép; chủ không cần mục "Đổi mật khẩu" riêng (có trong Tài khoản)
  const nav = NAV.filter(([href]) => (role === "STAFF" ? staffAllowed(href) : href !== "/admin/tai-khoan/mat-khau"));
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? path === href : path === href || path.startsWith(href + "/"));

  // Tự cập nhật mỗi phút để thấy đơn mới
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, 60_000);
    return () => clearInterval(t);
  }, [router]);

  const badge = newOrders > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs font-semibold leading-5 text-white" aria-label={`${newOrders} đơn mới`}>{newOrders}</span>;
  const extra = (
    <>
      <Link href="/" className="flex h-10 items-center gap-3 rounded-md px-3 text-sm text-leaf-100 hover:bg-leaf-800"><ExternalLink size={18} /> Trang khách</Link>
      <SignOutButton className="h-10 cursor-pointer rounded-md px-3 text-left text-sm text-leaf-100 hover:bg-leaf-800" />
    </>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col bg-leaf-900 p-3 text-white md:flex print:hidden">
        <div className="px-3 py-3 font-display text-2xl font-bold">{name}</div>
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map(([href, label, Icon]) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn("flex h-10 items-center gap-3 rounded-md px-3 text-sm hover:bg-leaf-800", active(href) && "bg-leaf-700 font-semibold hover:bg-leaf-700")}>
              <Icon size={18} /> <span className="flex-1">{label}</span> {href === "/admin" && badge}
            </Link>
          ))}
        </nav>
        {extra}
      </aside>

      {open && <button aria-label="Đóng menu" className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-leaf-900 text-white md:hidden print:hidden">
        {open && (
          <div className="grid grid-cols-2 gap-1 border-b border-leaf-700 p-3" onClick={() => setOpen(false)}>
            {nav.slice(4).map(([href, label, Icon]) => (
              <Link key={href} href={href} className={cn("flex h-11 items-center gap-3 rounded-md px-3 text-sm", active(href) && "bg-leaf-700")}><Icon size={18} /> {label}</Link>
            ))}
            {extra}
          </div>
        )}
        <nav className="grid h-16 grid-cols-5">
          {nav.slice(0, 4).map(([href, label, Icon]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active(href) ? "page" : undefined} className={cn("relative flex flex-col items-center justify-center gap-1 text-xs text-leaf-100", active(href) && "bg-leaf-700 font-semibold text-white")}>
              <Icon size={20} /> {label}
              {href === "/admin" && <span className="absolute right-2 top-1">{badge}</span>}
            </Link>
          ))}
          <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex flex-col items-center justify-center gap-1 text-xs text-leaf-100"><Menu size={20} /> Thêm</button>
        </nav>
      </div>
    </>
  );
}
