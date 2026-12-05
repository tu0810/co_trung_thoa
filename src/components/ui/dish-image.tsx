import { cn } from "@/lib/utils";

/** Ảnh món/mâm; nếu chưa có ảnh thì hiện ô màu + chữ cái đầu */
export function DishImage({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={cn("object-cover", className)} />;
  return (
    <div className={cn("flex items-center justify-center bg-gradient-to-br from-amber-100 to-red-100 text-3xl font-bold text-red-800/60", className)}>
      {alt.charAt(0)}
    </div>
  );
}
