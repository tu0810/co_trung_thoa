import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cho phép upload ảnh qua server action (mặc định chỉ 1MB)
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
