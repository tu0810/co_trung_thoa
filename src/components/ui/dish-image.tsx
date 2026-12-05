import { cn } from "@/lib/utils";
import { DishArt, MamArt } from "@/components/dish-art";

/** Ảnh món/mâm; chưa có ảnh thì vẽ minh họa. Truyền `dishes` để vẽ cả mâm. */
export function DishImage({ src, alt, dishes, className }: { src?: string | null; alt: string; dishes?: string[]; className?: string }) {
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} loading="lazy" className={cn("object-cover", className)} />;
  return (
    <div className={cn("flex items-center justify-center overflow-hidden bg-leaf-100", className)}>
      {dishes || alt.startsWith("Mâm") ? <MamArt dishes={dishes} className="h-[92%] w-[92%]" /> : <DishArt name={alt} className="h-[92%] w-[92%]" />}
    </div>
  );
}
