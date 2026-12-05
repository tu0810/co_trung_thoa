"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function QuoteActions() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mb-4 flex gap-2 print:hidden">
      <Button onClick={() => window.print()}>In phiếu</Button>
      <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(window.location.href); setCopied(true); }}>{copied ? "Đã chép link" : "Chép link gửi Zalo"}</Button>
    </div>
  );
}
