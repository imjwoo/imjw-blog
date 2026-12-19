import { studioPlacements } from "@/data/studio-placements";
import { localStudioPreview } from "@/lib/studio/local-preview";
import { LocalStudioFigures } from "./local-studio-figures";
import { LiveStudioFigures } from "./published-drawings";

export function StudioFigures({ slug, anchorId }: { slug: string; anchorId: string }) {
  if (localStudioPreview) return <LocalStudioFigures slug={slug} anchorId={anchorId} />;
  return <LiveStudioFigures slug={slug} anchorId={anchorId} backup={studioPlacements.filter((item) => item.postSlug === slug && item.anchorId === anchorId)} />;
}
