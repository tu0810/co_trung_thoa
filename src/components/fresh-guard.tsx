"use client";
import { useEffect } from "react";

// Mỗi lần máy chủ vẽ lại trang sẽ có dấu mới. Sau khi lưu, nếu trang không nhận dấu mới
// (Next.js thỉnh thoảng kẹt không vẽ lại khi trang có khung chờ loading.tsx) thì tải lại cả trang.
let stamp = "";

/** Đặt trong trang, stamp đổi mỗi lần máy chủ vẽ lại */
export function FreshMark({ v }: { v: string }) {
  useEffect(() => { stamp = v; }, [v]);
  return null;
}

/** Gọi ngay sau khi lưu thành công */
export function ensureFresh(ms = 2500) {
  const before = stamp;
  setTimeout(() => { if (stamp === before) window.location.reload(); }, ms);
}
