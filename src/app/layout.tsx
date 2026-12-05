import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cỗ Vĩnh Ninh – Dịch vụ nấu cỗ thuê",
  description: "Nấu cỗ trọn gói theo mâm: cỗ cưới, cỗ giỗ, cỗ tân gia",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
