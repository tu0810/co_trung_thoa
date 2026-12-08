import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { PendingButton } from "./pending-button";

const variants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-brand-700 text-white hover:bg-brand-800",
        outline: "border border-slate-300 bg-white hover:bg-slate-50",
        secondary: "bg-leaf-100 text-leaf-800 hover:bg-leaf-100/70",
        ghost: "hover:bg-slate-100",
        destructive: "bg-brand-600 text-white hover:bg-brand-700",
        link: "text-brand-700 underline-offset-4 hover:underline",
      },
      size: { default: "h-9 px-4 py-2", sm: "h-8 px-3 text-xs", lg: "h-11 px-6 text-base", icon: "h-9 w-9" },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

/** Gộp class bằng tailwind-merge để class truyền vào luôn thắng class mặc định */
export const buttonVariants = (o?: Parameters<typeof variants>[0]) => cn(variants(o));

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <PendingButton className={buttonVariants({ variant, size, className })} {...props} />;
}
