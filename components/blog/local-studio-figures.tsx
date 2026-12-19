"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { localPlacementEvent, readLocalPlacements } from "@/lib/studio/local-preview";
import type { Placement } from "@/lib/studio/types";

export function LocalStudioFigures({ slug, anchorId }: { slug: string; anchorId: string }) {
  const [figures, setFigures] = useState<(Placement & { url: string })[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let request = 0;
    let unsubscribe: (() => void) | undefined;
    async function refresh() {
      const current = ++request;
      const rows = readLocalPlacements().filter((item) => item.post_slug === slug && item.anchor_id === anchorId);
      setError(false);
      if (!rows.length) { setFigures([]); return; }
      const { getStudioClient } = await import("@/lib/studio/client");
      if (!active || current !== request) return;
      const client = getStudioClient();
      if (!client) { setError(true); return; }
      const { data, error: failure } = await client.storage.from("studio").createSignedUrls(rows.map((row) => row.preview_path), 3600);
      if (!active || current !== request) return;
      if (failure || !data || data.some((item) => !item.signedUrl)) { setFigures([]); setError(true); return; }
      setFigures(rows.map((row, index) => ({ ...row, url: data[index].signedUrl })));
    }
    void refresh();
    void import("@/lib/studio/client").then(({ getStudioClient }) => {
      if (!active) return;
      const subscription = getStudioClient()?.auth.onAuthStateChange(() => { void refresh(); });
      unsubscribe = () => subscription?.data.subscription.unsubscribe();
    });
    window.addEventListener("storage", refresh);
    window.addEventListener(localPlacementEvent, refresh);
    const timer = window.setInterval(refresh, 30 * 60 * 1000);
    return () => { active = false; unsubscribe?.(); window.removeEventListener("storage", refresh); window.removeEventListener(localPlacementEvent, refresh); window.clearInterval(timer); };
  }, [slug, anchorId]);
  return <>
    {error ? <p className="rounded border p-4 text-sm">로컬 그림을 보려면 작업실에 로그인한 뒤 새로고침해주세요.</p> : null}
    {figures.map((item) => <figure key={item.id} className="my-10">
      <a href={item.url} target="_blank" rel="noreferrer"><Image src={item.url} alt={item.caption} width={1600} height={1000} unoptimized className="h-auto w-full rounded-lg border border-border bg-white object-contain" /></a>
      <figcaption className="mt-3 text-center text-sm text-muted-foreground">{item.caption}</figcaption>
    </figure>)}
  </>;
}
