import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cho phép upload ảnh qua server action (mặc định chỉ 1MB)
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // Một số lớp bảo vệ cơ bản khi đưa web lên mạng
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
