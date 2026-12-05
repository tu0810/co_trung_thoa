"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Phone } from "lucide-react";
import { site, zaloNumber } from "@/config/site";
import { cn } from "@/lib/utils";

const item = "flex items-center justify-center gap-2 text-sm font-semibold";

/** Chưa nhập số trong src/config/site.ts thì nút hiện mờ và không bấm được */
function ContactLink({ kind, children, className }: { kind: "call" | "zalo"; children: React.ReactNode; className?: string }) {
  const n = kind === "call" ? site.phone : zaloNumber();
  const icon = kind === "call" ? <Phone size={18} /> : <MessageCircle size={18} />;
  if (!n) return <span className={cn(item, "opacity-50", className)} title="Nhập số trong src/config/site.ts">{icon} {children}</span>;
  return (
    <a href={kind === "call" ? `tel:${n}` : `https://zalo.me/${n}`} {...(kind === "zalo" ? { target: "_blank", rel: "noreferrer" } : {})} className={cn(item, className)}>
      {icon} {children}
    </a>
  );
}

export const ContactButtons = ({ className }: { className?: string }) => (
  <div className={cn("flex flex-wrap gap-3", className)}>
    <ContactLink kind="call" className="h-11 rounded-md border bg-white px-5 text-slate-800">{site.phone ? `Gọi ${site.phone}` : "Gọi (chưa nhập số)"}</ContactLink>
    <ContactLink kind="zalo" className="h-11 rounded-md border bg-white px-5 text-slate-800">Nhắn Zalo</ContactLink>
  </div>
);

/** Thanh liên hệ cố định dưới màn hình điện thoại (ẩn ở trang đặt cỗ vì trang đó có thanh riêng) */
export function MobileContactBar() {
  if (usePathname() === "/dat-co") return <div className="h-28 bg-leaf-900 lg:hidden" />;
  return (
    <>
      <div className="h-14 bg-leaf-900 md:hidden" />
      <div className="fixed inset-x-0 bottom-0 z-20 grid h-14 grid-cols-3 border-t bg-white md:hidden">
        <ContactLink kind="call">Gọi</ContactLink>
        <ContactLink kind="zalo" className="border-l">Zalo</ContactLink>
        <Link href="/dat-co" className={cn(item, "bg-brand-700 text-white")}>Đặt cỗ</Link>
      </div>
    </>
  );
}
