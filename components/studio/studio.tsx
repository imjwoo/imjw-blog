"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import Image from "next/image";
import { getStudioClient, studioEmail } from "@/lib/studio/client";
import { localStudioPreview, readLocalPlacements, writeLocalPlacements } from "@/lib/studio/local-preview";
import { deleteDrawing, removeDrawingFiles } from "@/lib/studio/storage";
import { notifyPublicationChange } from "@/lib/studio/publication-state";
import type { Drawing } from "@/lib/studio/types";
import { DrawingEditor } from "./editor-loader";
import { PdfNotes } from "./pdf-notes";
import { PlacementPicker } from "./placement-picker";

export function Studio() {
  const [area, setArea] = useState<"drawing" | "pdf">("drawing");
  const client = getStudioClient();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [owner, setOwner] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [editor, setEditor] = useState<{ drawing: Drawing | null } | null>(null);
  const [placement, setPlacement] = useState<Drawing | null>(null);
  const [cleanupIds, setCleanupIds] = useState<string[]>([]);
  const userId = user?.id;

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(({ data }) => { if (active) setUser(data.user); });
    const { data } = client.auth.onAuthStateChange((_event, session) => { setUser(session?.user ?? null); });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [client]);

  useEffect(() => {
    setOwner(false);
    if (!client || !userId) return;
    let active = true;
    void client.from("studio_admins").select("user_id").eq("user_id", userId).maybeSingle().then(({ data, error }) => {
      if (!active) return;
      if (error || !data) setMessage("작업실 소유자 권한을 확인할 수 없습니다. 계정 권한과 연결을 확인해주세요.");
      else { setOwner(true); setMessage(""); }
    });
    return () => { active = false; };
  }, [client, userId]);

  const refresh = useCallback(async () => {
    if (!client) return;
    setBusy(true);
    try {
      const { data, error } = await client.from("studio_drawings").select("*").order("updated_at", { ascending: false });
      if (error) throw error;
      const rows = data as Drawing[];
      setDrawings(rows);
      if (rows.length) {
        const { data: urls, error: urlError } = await client.storage.from("studio").createSignedUrls(rows.map((row) => row.preview_path), 3600);
        if (urlError) throw urlError;
        setPreviews(Object.fromEntries((urls ?? []).filter((item) => item.signedUrl).map((item) => [item.path!, item.signedUrl])));
      }
    } catch { setMessage("그림 목록을 불러오지 못했습니다. 연결을 확인하고 새로고침해주세요."); }
    finally { setBusy(false); }
  }, [client]);

  useEffect(() => { if (owner) void refresh(); }, [owner, refresh]);

  async function remove(drawing: Drawing) {
    if (!client) return;
    setBusy(true); setMessage("");
    try {
      const { count, error } = await client.from("studio_placements").select("id", { count: "exact", head: true }).eq("drawing_id", drawing.id);
      if (error) throw error;
      if (!window.confirm(`‘${drawing.title}’ 그림을 삭제할까요?\n${count ? `블로그에 게시한 ${count}곳에서도 함께 제거됩니다.\n` : ""}저장된 그림과 편집 원본은 복구할 수 없습니다.`)) return;
      const result = await deleteDrawing(drawing);
      if (localStudioPreview) writeLocalPlacements(readLocalPlacements().filter((item) => item.drawing_id !== drawing.id));
      notifyPublicationChange("*");
      setDrawings((items) => items.filter((item) => item.id !== drawing.id));
      if (!result.filesRemoved) setCleanupIds((items) => [...items, drawing.id]);
      setMessage(result.filesRemoved ? "그림을 삭제했습니다. 게시된 그림도 함께 해제했습니다." : "그림과 게시를 삭제했습니다. 파일 정리가 완료되지 않았습니다. 아래 버튼으로 다시 정리해주세요.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "그림을 삭제하지 못했습니다. 연결을 확인해주세요."); }
    finally { setBusy(false); }
  }

  async function retryCleanup() {
    setBusy(true);
    try {
      for (const id of cleanupIds) {
        await removeDrawingFiles(id);
        setCleanupIds((items) => items.filter((item) => item !== id));
      }
      setMessage("남은 그림 파일도 정리했습니다.");
    } catch { setMessage("파일 정리를 완료하지 못했습니다. 연결을 확인한 뒤 다시 시도해주세요."); }
    finally { setBusy(false); }
  }

  if (!client) return <div className="mx-auto max-w-lg space-y-4 px-6 py-20"><Link href="/blog">← 블로그</Link><h1 className="text-2xl font-semibold">그림 작업실</h1><p>작업실을 사용하려면 Supabase 연결 설정이 필요합니다.</p><p className="text-sm text-muted-foreground">관리자 설정 안내: docs/drawing-studio.md</p></div>;
  if (!owner) return (
    <div className="studio-surface grid min-h-dvh place-items-center bg-stone-100 px-6 text-stone-900">
      <form className="w-full max-w-sm space-y-5 rounded-2xl border bg-white p-8" onSubmit={async (event) => {
        event.preventDefault(); setBusy(true); setMessage("");
        try {
          const { error } = await client.auth.signInWithPassword({ email: studioEmail(identifier), password });
          if (error) throw error;
          setPassword("");
        } catch { setMessage("로그인하지 못했습니다. 아이디·비밀번호와 연결 상태를 확인해주세요."); }
        finally { setBusy(false); }
      }}>
        <Link href="/blog" className="text-sm text-stone-500">← 블로그</Link>
        <div><p className="text-xs tracking-widest text-orange-700">IMJW STUDIO</p><h1 className="mt-2 text-2xl font-semibold">생각을 그리는 작업실</h1><p className="mt-3 text-sm leading-6 text-stone-500">흐름을 그리고, 저장하고, 글에 연결하세요.</p></div>
        {localStudioPreview ? <p className="rounded bg-blue-50 p-3 text-xs leading-6">로컬 연습 모드 · 그림은 클라우드에 저장되며 문단 배치는 이 브라우저에만 남습니다.</p> : null}
        {user === undefined ? <p>로그인 확인 중…</p> : user ? <button type="button" className="studio-button" onClick={() => void client.auth.signOut()}>다른 계정으로 로그인</button> : <>
          <label className="block space-y-2 text-sm"><span>아이디</span><input required autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="studio-field w-full rounded-lg border p-3" /></label>
          <label className="block space-y-2 text-sm"><span>비밀번호</span><input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="studio-field w-full rounded-lg border p-3" /></label>
          <button className="studio-button studio-primary w-full" disabled={busy}>{busy ? "확인 중…" : "작업실 열기"}</button>
        </>}
        {message ? <p role="alert" className="text-sm text-orange-800">{message}</p> : null}
      </form>
    </div>
  );

  return (
    <div className="studio-surface min-h-dvh bg-[#f6f5f2] text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-6 py-4">
        <div><Link href="/blog" className="text-xs text-stone-500">← 블로그</Link><h1 className="mt-1 text-xl font-semibold">IMJW 그림 작업실</h1></div>
        <div className="flex gap-2"><button className="studio-button" disabled={busy} onClick={() => void refresh()}>새로고침</button><button className="studio-button" onClick={() => void client.auth.signOut()}>로그아웃</button><button className="studio-button studio-primary" onClick={() => setEditor({ drawing: null })}>＋ 새 그림</button></div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">
        <nav aria-label="작업실 영역" className="mb-8 flex gap-2"><button className={`studio-button ${area === "drawing" ? "studio-primary" : ""}`} aria-pressed={area === "drawing"} onClick={() => setArea("drawing")}>그림</button><button className={`studio-button ${area === "pdf" ? "studio-primary" : ""}`} aria-pressed={area === "pdf"} onClick={() => setArea("pdf")}>PDF 노트</button></nav>
        {area === "pdf" ? <PdfNotes /> : <>
        {localStudioPreview ? <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm leading-7">로컬 연습 모드 · 그림은 클라우드에 저장되며 문단 배치는 이 브라우저에만 남습니다. <Link className="underline" href="/blog/local-drawing-playground">연습 글 열기 ↗</Link></div> : null}
        <h2 className="text-2xl font-semibold">내 그림</h2><p className="mt-3 text-sm leading-7 text-stone-500">아이패드에서는 펜으로, PC에서는 도형과 화살표로 그려보세요. 편집기의 이미지 도구로 기존 이미지도 넣을 수 있습니다.</p>
        {message ? <p className="mt-5 rounded-lg bg-orange-100 p-4 text-sm" role="status">{message}</p> : null}
        {cleanupIds.length ? <button className="studio-button mt-3" disabled={busy} onClick={() => void retryCleanup()}>남은 파일 정리</button> : null}
        {drawings.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed border-stone-300 py-20 text-center"><p>{busy ? "그림을 불러오는 중…" : "첫 번째 흐름을 그려보세요."}</p><button className="studio-button studio-primary mt-5" onClick={() => setEditor({ drawing: null })}>새 그림 시작하기</button></div> : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{drawings.map((drawing) => <article key={drawing.id} className="overflow-hidden rounded-xl border bg-white">
            <button className="relative block aspect-[4/3] w-full bg-white" aria-label={`${drawing.title} 편집`} onClick={() => setEditor({ drawing })}>{previews[drawing.preview_path] ? <Image src={previews[drawing.preview_path]} alt={drawing.title} fill unoptimized className="object-contain p-4" /> : <span className="text-sm text-stone-400">미리보기</span>}</button>
            <div className="border-t p-4"><h3 className="truncate font-semibold">{drawing.title}</h3><p className="mt-1 text-xs text-stone-500">{new Date(drawing.updated_at).toLocaleString("ko-KR")} · 버전 {drawing.revision}</p><div className="mt-4 flex flex-wrap gap-2"><button className="studio-button" disabled={busy} onClick={() => setEditor({ drawing })}>편집</button><button className="studio-button" disabled={busy} onClick={() => setPlacement(drawing)}>블로그에 게시</button><button className="studio-button !text-red-700" disabled={busy} aria-label={`${drawing.title} 삭제`} onClick={() => void remove(drawing)}>삭제</button></div></div>
          </article>)}</div>
        )}
        </>}
      </main>
      {editor ? <DrawingEditor key={editor.drawing?.id ?? "new"} drawing={editor.drawing} onClose={() => { setEditor(null); void refresh(); }} onSaved={() => { /* Keep the editor's initial scene stable across saves. */ }} onPlace={(drawing) => { setEditor(null); setPlacement(drawing); void refresh(); }} /> : null}
      {placement ? <PlacementPicker drawing={placement} onClose={() => setPlacement(null)} /> : null}
    </div>
  );
}
