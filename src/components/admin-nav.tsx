"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChartColumn, Carrot, CalendarDays, ChefHat, ChevronDown, ClipboardList, ExternalLink, House, Menu, PackagePlus, Printer, Receipt, ShoppingBasket, Store, Tags, Users, Utensils, Warehouse, UserCog, History, DatabaseBackup, KeyRound, Contact, Wallet, type LucideIcon } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { staffAllowed } from "@/lib/roles";
import { cn } from "@/lib/utils";

type Item = readonly [href: string, label: string, Icon: LucideIcon];

// Nhóm menu theo chủ đề. Nhóm không có tiêu đề luôn hiện (Hôm nay).
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "", items: [["/admin", "Hôm nay", House]] },
  { title: "Đặt cỗ", items: [["/admin/don", "Đơn hàng", ClipboardList], ["/admin/lich", "Lịch cỗ", CalendarDays], ["/admin/khach", "Khách hàng", Contact], ["/admin/phieu-bep", "Phiếu bếp, giao", Printer]] },
  { title: "Mua hàng", items: [["/admin/di-cho", "Đi chợ", ShoppingBasket], ["/admin/nhap", "Nhập hàng", PackagePlus], ["/admin/nha-cung-cap", "Nhà cung cấp", Store], ["/admin/gia", "Bảng giá", Tags]] },
  { title: "Kho & thực đơn", items: [["/admin/ton-kho", "Tồn kho", Warehouse], ["/admin/nguyen-lieu", "Nguyên liệu", Carrot], ["/admin/mon", "Món ăn", Utensils], ["/admin/mam", "Mâm mẫu", ChefHat]] },
  { title: "Tài chính", items: [["/admin/so-quy", "Sổ quỹ", Wallet], ["/admin/bao-cao", "Báo cáo", ChartColumn], ["/admin/chi-phi", "Chi phí chung", Receipt], ["/admin/nhan-cong", "Nhân công", Users]] },
  { title: "Hệ thống", items: [["/admin/tai-khoan", "Tài khoản", UserCog], ["/admin/nhat-ky", "Nhật ký", History], ["/admin/sao-luu", "Sao lưu", DatabaseBackup], ["/admin/tai-khoan/mat-khau", "Đổi mật khẩu", KeyRound]] },
];
// 4 mục nhanh ở thanh dưới trên điện thoại
const QUICK = ["/admin", "/admin/don", "/admin/lich", "/admin/di-cho"];

export function AdminNav({ name, newOrders, role }: { name: string; newOrders: number; role: string }) {
  // Nhân viên chỉ thấy trang được phép; chủ không cần mục "Đổi mật khẩu" riêng (có trong Tài khoản)
  const allow = (href: string) => (role === "STAFF" ? staffAllowed(href) : href !== "/admin/tai-khoan/mat-khau");
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter(([href]) => allow(href)) })).filter((g) => g.items.length);
  const flat = groups.flatMap((g) => g.items);
  const quick = [...flat.filter(([h]) => QUICK.includes(h)), ...flat.filter(([h]) => !QUICK.includes(h))].slice(0, 4);
  const home = flat[0]?.[0] ?? "/admin";

  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? path === href : path === href || path.startsWith(href + "/"));
  const activeGroup = () => groups.find((g) => g.title && g.items.some(([h]) => active(h)))?.title ?? "";

  // Nhóm đang mở; nhóm chứa trang hiện tại tự mở khi chuyển trang
  const [expanded, setExpanded] = useState<string[]>(() => [activeGroup()]);
  useEffect(() => {
    const g = activeGroup();
    if (g) setExpanded((e) => (e.includes(g) ? e : [...e, g]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  const toggle = (t: string) => setExpanded((e) => (e.includes(t) ? e.filter((x) => x !== t) : [...e, t]));

  // Tự cập nhật mỗi phút để thấy đơn mới
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, 60_000);
    return () => clearInterval(t);
  }, [router]);

  const badge = newOrders > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs font-semibold leading-5 text-white" aria-label={`${newOrders} đơn mới`}>{newOrders}</span>;
  const link = ([href, label, Icon]: Item) => (
    <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn("flex h-10 items-center gap-3 rounded-md px-3 text-sm hover:bg-leaf-800", active(href) && "bg-leaf-700 font-semibold hover:bg-leaf-700")}>
      <Icon size={18} /> <span className="flex-1">{label}</span> {href === "/admin" && badge}
    </Link>
  );
  const menu = (
    <nav className="flex flex-col gap-1">
      {groups.map((g) => {
        if (!g.title) return g.items.map(link);
        const isOpen = expanded.includes(g.title);
        return (
          <div key={g.title}>
            <button type="button" onClick={() => toggle(g.title)} aria-expanded={isOpen} className="flex h-9 w-full cursor-pointer items-center justify-between rounded-md px-3 text-xs font-semibold uppercase tracking-wide text-leaf-100/70 hover:bg-leaf-800">
              {g.title} <ChevronDown size={16} className={cn("transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen && <div className="flex flex-col gap-1 pl-2">{g.items.map(link)}</div>}
          </div>
        );
      })}
      <div className="mt-2 flex flex-col gap-1 border-t border-leaf-700 pt-2">
        <Link href="/" className="flex h-10 items-center gap-3 rounded-md px-3 text-sm text-leaf-100 hover:bg-leaf-800"><ExternalLink size={18} /> Trang khách</Link>
        <SignOutButton className="h-10 cursor-pointer rounded-md px-3 text-left text-sm text-leaf-100 hover:bg-leaf-800" />
      </div>
    </nav>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col bg-leaf-900 text-white md:flex print:hidden">
        <Link href={home} className="block px-6 py-6 font-display text-2xl font-bold hover:text-leaf-100">{name}</Link>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">{menu}</div>
      </aside>

      {open && <button aria-label="Đóng menu" className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-leaf-900 text-white md:hidden print:hidden">
        {open && (
          <div className="max-h-[70vh] overflow-y-auto overscroll-contain border-b border-leaf-700 p-3" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
            <Link href={home} className="mb-2 block px-3 font-display text-xl font-bold">{name}</Link>
            {menu}
          </div>
        )}
        <nav className="grid h-16 grid-cols-5">
          {quick.map(([href, label, Icon]) => (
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
