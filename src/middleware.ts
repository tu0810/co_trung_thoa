import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";
import { staffAllowed } from "@/lib/roles";

// /admin: chủ vào được hết; nhân viên chỉ vào các trang làm việc, trang khác chuyển về Lịch cỗ
export default withAuth(
  (req) => {
    const role = req.nextauth.token?.role;
    if (role === "STAFF" && !staffAllowed(req.nextUrl.pathname)) return NextResponse.redirect(new URL("/admin/lich", req.url));
    // Trang đi chợ luôn có ?ngay= trên địa chỉ: không có thì Next.js không cập nhật trang sau khi thêm/bỏ đồ
    if (req.nextUrl.pathname === "/admin/di-cho" && !req.nextUrl.searchParams.has("ngay")) {
      const url = req.nextUrl.clone();
      url.searchParams.set("ngay", new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10));
      return NextResponse.redirect(url);
    }
  },
  {
    pages: { signIn: "/dang-nhap" },
    callbacks: { authorized: ({ token }) => token?.role === "ADMIN" || token?.role === "STAFF" },
  }
);

export const config = { matcher: ["/admin/:path*"] };
