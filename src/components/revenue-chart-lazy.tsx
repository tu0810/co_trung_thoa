"use client";
import dynamic from "next/dynamic";

/** Recharts nặng (~140kB): tải riêng sau khi trang đã hiện */
export const RevenueChart = dynamic(() => import("./revenue-chart").then((m) => m.RevenueChart), {
  ssr: false,
  loading: () => <div className="h-[340px] animate-pulse rounded-lg bg-slate-100" />,
});
