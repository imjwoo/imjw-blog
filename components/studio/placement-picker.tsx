"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { posts, type BlogContentBlock } from "@/data/site";
import { getStudioClient } from "@/lib/studio/client";
import { localStudioPreview, readLocalPlacements, writeLocalPlacements } from "@/lib/studio/local-preview";
import { notifyPublicationChange } from "@/lib/studio/publication-state";
import type { Drawing, Placement } from "@/lib/studio/types";

function label(block: BlogContentBlock) {
  if ("text" in block) return block.text;
  if ("items" in block) return block.items.join(" / ");
  if (block.type === "code") return block.code;
  if (block.type === "image" || block.type === "diagram") return block.alt || "이미지";
  if (block.type === "table") return "표";
  return "구분선";
}

export function PlacementPicker({ drawing, onClose }: { drawing: Drawing; onClose: () => void }) {
  const [slug, setSlug] = useState(posts[0]?.slug ?? "");
  const [anchor, setAnchor] = useState("__start");
  const [caption, setCaption] = useState(drawing.title);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const post = posts.find((item) => item.slug === slug);

  useEffect(() => {
    let active = true;
    setPlacements([]);
    if (localStudioPreview) { setPlacements(readLocalPlacements().filter((item) => item.post_slug === slug)); return; }
    void getStudioClient()!.from("studio_placements").select("*").eq("post_slug", slug).order("id").then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage("배치 목록을 불러오지 못했습니다.");
      else setPlacements(data as Placement[]);
    });
    return () => { active = false; };
  }, [slug]);

  async function place() {
    if (!post || !caption.trim()) return;
    setBusy(true); setMessage("");
    const old = placements.find((item) => item.anchor_id === anchor && item.drawing_id === drawing.id);
    const row: Placement = {
      id: old?.id ?? crypto.randomUUID(), post_slug: slug, anchor_id: anchor,
      drawing_id: drawing.id, preview_path: drawing.preview_path, caption: caption.trim(),
    };
    if (localStudioPreview) {
      try {
        writeLocalPlacements([...readLocalPlacements().filter((item) => item.id !== row.id), row]);
        setPlacements((items) => [...items.filter((item) => item.id !== row.id), row]);
        setMessage("이 브라우저에 배치했습니다. 아래 로컬 글 미리보기에서 바로 확인하세요.");
      } catch { setMessage("브라우저 저장 공간을 사용할 수 없습니다."); }
      setBusy(false); return;
    }
    const { error } = await getStudioClient()!.from("studio_placements").upsert(row, { onConflict: "post_slug,anchor_id,drawing_id" });
    if (error) setMessage("배치를 저장하지 못했습니다. 다시 시도해주세요.");
    else {
      setPlacements((items) => [...items.filter((item) => item.id !== row.id), row]);
      notifyPublicationChange(slug);
      setMessage("게시했습니다. 공개 글에 바로 반영됩니다. 이후 그림만 저장해도 이 게시 버전은 유지됩니다.");
    }
    setBusy(false);
  }

  async function remove(id: string) {
    setBusy(true);
    if (localStudioPreview) {
      try {
        writeLocalPlacements(readLocalPlacements().filter((item) => item.id !== id));
        setPlacements((items) => items.filter((item) => item.id !== id));
        setMessage("로컬 배치를 삭제했습니다.");
      } catch { setMessage("브라우저 저장 공간을 사용할 수 없습니다."); }
      setBusy(false); return;
    }
    const { error } = await getStudioClient()!.from("studio_placements").delete().eq("id", id);
    if (error) setMessage("배치를 삭제하지 못했습니다.");
    else {
      setPlacements((items) => items.filter((item) => item.id !== id));
      notifyPublicationChange(slug);
      setMessage("게시를 해제했습니다. 공개 글에서 바로 제거됩니다.");
    }
    setBusy(false);
  }

  const knownAnchors = new Set(["__start", ...(post?.content ?? []).flatMap((block) => block.sourceId ? [block.sourceId] : [])]);
  return (
    <div className="studio-surface fixed inset-0 z-[70] overflow-y-auto bg-stone-100 text-stone-900">
      <div className="mx-auto max-w-3xl space-y-6 px-5 py-8">
        <button className="studio-button" onClick={onClose} disabled={busy}>← 작업실</button>
        <div><p className="text-sm text-orange-700">블로그에 게시</p><h1 className="mt-2 text-2xl font-semibold">{drawing.title}</h1></div>
        {localStudioPreview ? <p className="rounded-lg bg-blue-100 p-4 text-sm">로컬 미리보기입니다. 그림은 클라우드에 저장하고, 문단 배치는 이 PC 브라우저에만 저장합니다.</p> : null}
        <label className="block space-y-2"><span>글 선택</span>
          <select className="studio-field w-full rounded-lg border p-3" value={slug} onChange={(e) => { setSlug(e.target.value); setAnchor("__start"); setMessage(""); }}>
            {posts.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
          </select>
        </label>
        <p className="text-sm text-stone-600">그림을 넣을 문단 아래의 위치를 선택하세요. 글 내용은 Notion에서 수정합니다.</p>
        <div className="rounded-xl border bg-white p-5 sm:p-8">
          <h2 className="mb-6 text-xl font-semibold">{post?.title ?? "발행된 글이 없습니다."}</h2>
          <label className="flex cursor-pointer items-center gap-3 rounded border border-dashed p-3 text-sm">
            <input type="radio" name="anchor" checked={anchor === "__start"} onChange={() => setAnchor("__start")} /> 본문 시작에 넣기
          </label>
          {post?.content?.map((block, index) => (
            <div key={block.sourceId ?? index} className="mt-5">
              <p className="whitespace-pre-wrap break-words text-sm leading-7">{label(block)}</p>
              {block.sourceId ? <label className="mt-3 flex cursor-pointer items-center gap-3 rounded border border-dashed p-3 text-sm text-orange-800">
                <input type="radio" name="anchor" checked={anchor === block.sourceId} onChange={() => setAnchor(block.sourceId!)} /> 이 문단 뒤에 넣기
              </label> : <p className="mt-2 text-xs text-stone-500">다음 Notion 동기화 후 이 문단에도 배치할 수 있습니다.</p>}
            </div>
          ))}
        </div>
        <label className="block space-y-2"><span>그림 설명</span><input maxLength={1000} value={caption} onChange={(e) => setCaption(e.target.value)} className="studio-field w-full rounded-lg border p-3" /></label>
        <button className="studio-button studio-primary" disabled={busy || !post || !caption.trim()} onClick={() => void place()}>{busy ? "저장 중…" : localStudioPreview ? "이 위치에 로컬 배치" : "이 위치에 게시"}</button>
        <p className="text-sm text-stone-600">{localStudioPreview ? "배포 없이 아래 링크에서 배치 결과를 바로 확인할 수 있습니다." : "게시와 게시 해제는 배포 없이 바로 반영됩니다. 그림 수정본을 공개하려면 같은 위치에 다시 게시해주세요."}</p>
        {message ? <p role="status" className="rounded-lg bg-orange-100 p-4 text-sm">{message}</p> : null}
        <h2 className="font-semibold">이 글에 게시한 그림</h2>
        {placements.length === 0 ? <p className="text-sm text-stone-500">아직 없습니다.</p> : placements.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 rounded-lg border bg-white p-4">
          <div><p>{item.caption}</p><p className="mt-1 text-xs text-stone-500">{!knownAnchors.has(item.anchor_id) ? "⚠ 연결된 문단이 없습니다. 새 위치에 배치 후 이 배치를 삭제해주세요." : item.anchor_id === "__start" ? "본문 시작" : "선택한 문단 뒤"}{item.drawing_id === drawing.id && item.preview_path !== drawing.preview_path ? " · 이전 그림 버전" : ""}</p></div>
          <button className="studio-button" disabled={busy} onClick={() => void remove(item.id)}>{localStudioPreview ? "로컬 배치 삭제" : "게시 해제"}</button>
        </div>)}
        {post ? <Link className="inline-block text-sm underline" href={`/blog/${post.slug}`} target="_blank">{localStudioPreview ? "로컬 글 미리보기 ↗" : "공개 글 확인 ↗"}</Link> : null}
      </div>
    </div>
  );
}
