import Image from "next/image";
import { studioPlacements } from "@/data/studio-placements";
import { localStudioPreview } from "@/lib/studio/local-preview";
import { LocalStudioFigures } from "./local-studio-figures";

export function StudioFigures({ slug, anchorId }: { slug: string; anchorId: string }) {
  if (localStudioPreview) return <LocalStudioFigures slug={slug} anchorId={anchorId} />;
  return studioPlacements.filter((item) => item.postSlug === slug && item.anchorId === anchorId).map((item) => (
    <figure key={item.id} className="my-10">
      <a href={item.src} target="_blank" rel="noreferrer" aria-label={`${item.caption} 원본 열기`}>
        <Image src={item.src} alt={item.caption} width={1600} height={1000} className="h-auto w-full rounded-lg border border-border bg-white object-contain" />
      </a>
      <figcaption className="mt-3 text-center text-sm text-muted-foreground">{item.caption}</figcaption>
    </figure>
  ));
}
