import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";
import { staffAllowed } from "@/lib/roles";
import { currentRole } from "@/lib/auth";

// /admin: chủ vào được hết; nhân viên chỉ vào các trang làm việc, trang khác chuyển về Lịch cỗ
export default withAuth(
  async (req) => {
    // Quyền lấy từ database, không tin quyền ghi trong phiên: nhân viên bị xóa / hạ quyền mất quyền ngay
    const role = await currentRole(req.nextauth.token?.uid);
    if (role !== "ADMIN" && role !== "STAFF") {
      const url = new URL("/dang-nhap", req.url);
      url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(url);
    }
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
    callbacks: { authorized: ({ token }) => !!token?.uid },
  }
);

// Chạy bằng Node.js để đọc được database
export const config = { matcher: ["/admin/:path*"], runtime: "nodejs" };
