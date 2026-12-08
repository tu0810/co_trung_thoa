"use client";
import Form from "next/form";
import { usePathname } from "next/navigation";

/** Form lọc (GET): chuyển trang phía trình duyệt thay vì tải lại toàn bộ trang */
export function GetForm(props: Omit<React.ComponentProps<typeof Form>, "action">) {
  return <Form action={usePathname()} {...props} />;
}
