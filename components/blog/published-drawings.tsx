"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useState } from "react";
import { matchingBackup, publicationEvent, visiblePublications } from "@/lib/studio/publication-state";
import type { PublicPublication, PublishedDrawing } from "@/lib/studio/types";
import { localStudioPreview } from "@/lib/studio/local-preview";

// null means the live service has not answered: retain server-rendered backups.
const Publications = createContext<PublishedDrawing[] | null>(null);

export function PublishedDrawingsProvider({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<{ slug: string; images: PublishedDrawing[] } | null>(null);
  const live = snapshot?.slug === slug ? snapshot.images : null;
  useEffect(() => {
    if (localStudioPreview) return;
    let active = true;
    let busy = false;
    let pending = false;
    let dispose = () => {};
    const cache = new Map<string, { url: string; expires: number }>();

    void import("@/lib/studio/client").then(({ getStudioClient }) => {
      if (!active) return;
      const client = getStudioClient();
      if (!client) return;
      async function refresh() {
        if (!active) return;
        if (busy) { pending = true; return; }
        busy = true;
        try {
          const rows: PublicPublication[] = [];
          for (let offset = 0; ; offset += 500) {
            const { data, error } = await client!.from("studio_publications").select("*").eq("post_slug", slug).order("id").range(offset, offset + 499);
            if (error) throw error;
            rows.push(...data as PublicPublication[]);
            if (data.length < 500) break;
          }
          const missing = [...new Set(rows.map((row) => row.preview_path))].filter((file) => (cache.get(file)?.expires ?? 0) <= Date.now());
          if (missing.length) {
            const { data, error } = await client!.storage.from("studio").createSignedUrls(missing, 3600);
            if (error || !data || data.some((item) => !item.signedUrl)) throw new Error("Published image unavailable");
            data.forEach((item, index) => cache.set(missing[index], { url: item.signedUrl, expires: Date.now() + 55 * 60 * 1000 }));
          }
          if (active) setSnapshot({ slug, images: rows.map((row) => ({
            id: row.id, postSlug: row.post_slug, anchorId: row.anchor_id,
            src: cache.get(row.preview_path)!.url, caption: row.caption, previewPath: row.preview_path,
          })) });
        } catch {
          // Keep the last successful result, or the static backup on first failure.
        } finally {
          busy = false;
          if (pending && active) { pending = false; void refresh(); }
        }
      }
      const refreshVisible = () => { if (document.visibilityState === "visible") void refresh(); };
      const storageChanged = (event: StorageEvent) => { if (event.key === publicationEvent) void refresh(); };
      // No row filter: DELETE payloads can contain only the primary key under RLS.
      const channel = client.channel(`published-drawings:${slug}:${crypto.randomUUID()}`)
        .on("system", {}, (payload) => {
          if (payload.extension === "postgres_changes" && payload.status === "ok") void refresh();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "studio_publications" }, () => void refresh())
        .subscribe((status) => { if (status === "SUBSCRIBED") void refresh(); });
      window.addEventListener(publicationEvent, refreshVisible);
      window.addEventListener("storage", storageChanged);
      window.addEventListener("focus", refreshVisible);
      document.addEventListener("visibilitychange", refreshVisible);
      const timer = window.setInterval(refreshVisible, 15000);
      dispose = () => {
        window.clearInterval(timer);
        window.removeEventListener(publicationEvent, refreshVisible);
        window.removeEventListener("storage", storageChanged);
        window.removeEventListener("focus", refreshVisible);
        document.removeEventListener("visibilitychange", refreshVisible);
        void client.removeChannel(channel);
      };
      void refresh();
    }).catch(() => { /* Static backups remain available if the client bundle cannot load. */ });
    return () => { active = false; dispose(); };
  }, [slug]);
  return <Publications.Provider value={live}>{children}</Publications.Provider>;
}

function PublishedFigure({ item, backup }: { item: PublishedDrawing; backup?: PublishedDrawing }) {
  const [source, setSource] = useState(item.src);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setSource(item.src); setFailed(false); }, [item.src]);
  return <figure className="my-10" data-publication-id={item.id}>
    {failed ? <p className="rounded border border-border p-4 text-sm text-muted-foreground">그림을 불러오지 못했습니다. 잠시 후 새로고침해주세요.</p> : <a href={source} target="_blank" rel="noreferrer" aria-label={`${item.caption} 원본 열기`}>
      <Image src={source} alt={item.caption} width={1600} height={1000} unoptimized className="h-auto w-full rounded-lg border border-border bg-white object-contain" onError={() => {
        if (backup && source !== backup.src) setSource(backup.src); else setFailed(true);
      }} />
    </a>}
    <figcaption className="mt-3 text-center text-sm text-muted-foreground">{item.caption}</figcaption>
  </figure>;
}

export function LiveStudioFigures({ slug, anchorId, backup }: { slug: string; anchorId: string; backup: PublishedDrawing[] }) {
  const live = useContext(Publications);
  const rows = visiblePublications(live, backup).filter((item) => item.postSlug === slug && item.anchorId === anchorId);
  return rows.map((item) => <PublishedFigure key={`${item.id}:${item.src}`} item={item} backup={matchingBackup(item, backup)} />);
}
