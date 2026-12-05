import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";
import { staffAllowed } from "@/lib/roles";

// /admin: chủ vào được hết; nhân viên chỉ vào các trang làm việc, trang khác chuyển về Lịch cỗ
export default withAuth(
  (req) => {
    const role = req.nextauth.token?.role;
    if (role === "STAFF" && !staffAllowed(req.nextUrl.pathname)) return NextResponse.redirect(new URL("/admin/lich", req.url));
  },
  {
    pages: { signIn: "/dang-nhap" },
    callbacks: { authorized: ({ token }) => token?.role === "ADMIN" || token?.role === "STAFF" },
  }
);

export const config = { matcher: ["/admin/:path*"] };
