"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { cn, money } from "@/lib/utils";
import { Input } from "@/components/ui/input";

type P = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "type"> & {
  /** Giá trị ban đầu (không điều khiển) */
  defaultValue?: number | null;
  /** Giá trị điều khiển từ ngoài, kèm onValue */
  value?: number | null;
  onValue?: (n: number | null) => void;
};

const digits = (s: string) => s.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
const show = (n: number | null | undefined) => (n == null ? "" : money(n));

/**
 * Ô nhập tiền: vừa gõ vừa hiện dấu chấm ngăn nghìn (15.000).
 * Form gửi lên chuỗi có dấu chấm, server đọc lại bằng cách bỏ mọi ký tự không phải số.
 */
export function MoneyInput(p: P) {
  // Giá trị từ server đổi (sau khi lưu, đổi ngày, đổi đơn) thì dựng lại ô
  return <Inner key={p.value === undefined ? String(p.defaultValue ?? "") : "c"} {...p} />;
}

function Inner({ defaultValue, value, onValue, className, placeholder, ...rest }: P) {
  const [own, setOwn] = useState(show(defaultValue));
  const text = value === undefined ? own : show(value);
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  // Giữ con trỏ đứng sau đúng chữ số người dùng vừa gõ
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || caret.current == null) return;
    let pos = 0;
    for (let seen = 0; pos < text.length && seen < caret.current; pos++) if (/\d/.test(text[pos])) seen++;
    el.setSelectionRange(pos, pos);
    caret.current = null;
  }, [text]);

  return (
    <div className={cn("relative", className)}>
      <Input
        ref={ref}
        {...rest}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        placeholder={placeholder && /^\d+$/.test(placeholder) ? money(Number(placeholder)) : placeholder}
        className="pr-7 text-right tabular-nums"
        onChange={(e) => {
          const el = e.target;
          caret.current = digits(el.value.slice(0, el.selectionStart ?? el.value.length)).length;
          const d = digits(el.value);
          const n = d ? Number(d) : null;
          if (value === undefined) setOwn(show(n));
          onValue?.(n);
        }}
      />
      <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-slate-400">đ</span>
    </div>
  );
}
