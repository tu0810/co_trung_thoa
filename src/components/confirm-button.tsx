"use client";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Nút gửi form có hỏi lại trước khi làm */
export const ConfirmButton = ({ message, ...p }: ButtonProps & { message: string }) => (
  <Button {...p} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }} />
);
