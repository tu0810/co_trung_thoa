import * as React from "react";
import { cn } from "@/lib/utils";

type P = React.HTMLAttributes<HTMLDivElement>;
export const Card = ({ className, ...p }: P) => (
  <div className={cn("rounded-xl border border-slate-200 bg-white shadow-sm", className)} {...p} />
);
export const CardHeader = ({ className, ...p }: P) => <div className={cn("p-4 pb-2", className)} {...p} />;
export const CardTitle = ({ className, ...p }: P) => <div className={cn("font-semibold text-lg", className)} {...p} />;
export const CardContent = ({ className, ...p }: P) => <div className={cn("p-4 pt-2", className)} {...p} />;
export const Badge = ({ className, ...p }: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("inline-block rounded-full px-2 py-0.5 text-xs font-medium", className)} {...p} />
);
