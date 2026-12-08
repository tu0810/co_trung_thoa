"use client";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";

/**
 * Nút bấm: khi form đang gửi (server action) thì khóa nút để không bấm 2 lần,
 * nút vừa bấm hiện vòng xoay ngay lập tức.
 */
export function PendingButton({ children, onClick, disabled, type, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  const [clicked, setClicked] = useState(false);
  useEffect(() => { if (!pending) setClicked(false); }, [pending]);
  const busy = pending && type !== "button";
  return (
    <button
      {...p}
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={(e) => { onClick?.(e); if (!e.defaultPrevented && type !== "button") setClicked(true); }}
    >
      {busy && clicked && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
