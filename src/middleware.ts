import { withAuth } from "next-auth/middleware";

// Chặn /admin: chỉ role ADMIN mới vào được
export default withAuth({
  pages: { signIn: "/dang-nhap" },
  callbacks: { authorized: ({ token }) => token?.role === "ADMIN" },
});

export const config = { matcher: ["/admin/:path*"] };
