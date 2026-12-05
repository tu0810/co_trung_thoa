import type { Metadata } from "next";
import { Be_Vietnam_Pro, Phudu } from "next/font/google";
import { site } from "@/config/site";
import "./globals.css";

const body = Be_Vietnam_Pro({ subsets: ["vietnamese", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });
const heading = Phudu({ subsets: ["vietnamese", "latin"], variable: "--font-heading" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? "http://localhost:3000"),
  title: { default: `${site.name} – Dịch vụ nấu cỗ thuê`, template: `%s | ${site.name}` },
  description: "Nấu cỗ trọn gói theo mâm: cỗ cưới, cỗ giỗ, cỗ tân gia",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${body.variable} ${heading.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
