"use client";

import { useEffect, useState } from "react";
import { loadStudioFont, renderTextLabel, studioFonts, type TextLabel } from "@/lib/studio/text-label";

export function TextLabelPicker({ initial, onApply, onClose, heading, applyLabel, notice, onBlankTitle }: {
  initial: TextLabel | null;
  onApply: (label: TextLabel, rendered: Awaited<ReturnType<typeof renderTextLabel>>) => void;
  onClose: () => void;
  heading?: string;
  applyLabel?: string;
  notice?: string;
  onBlankTitle?: () => void;
}) {
  const [label, setLabel] = useState<TextLabel>(initial ?? { version: 1, text: "", fontId: "nanumgothic", size: 20, color: "#1c1917" });
  const [family, setFamily] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setFamily(""); setError("");
    void loadStudioFont(label.fontId).then((name) => { if (active) setFamily(name); }).catch(() => { if (active) setError("글씨체를 불러오지 못했습니다. 다시 선택해주세요."); });
    return () => { active = false; };
  }, [label.fontId]);
  return <section role="dialog" aria-modal="true" aria-label="글상자 글씨체" className="studio-surface absolute bottom-3 right-3 top-3 z-[80] w-[min(380px,calc(100%-24px))] overflow-y-auto rounded-xl border border-stone-300 bg-white p-5 text-stone-900 shadow-xl">
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault(); setBusy(true); setError("");
      try { onApply(label, await renderTextLabel(label)); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "글상자를 만들지 못했습니다."); }
      finally { setBusy(false); }
    }}>
      <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{heading ?? (initial ? "글상자 수정" : "새 글상자")}</h2><button type="button" className="studio-button" disabled={busy} onClick={onClose}>닫기</button></div>
      {notice ? <p className="rounded-lg bg-orange-50 p-3 text-sm leading-6">{notice}</p> : null}
      <label className="block space-y-2 text-sm"><span>글씨체</span><select disabled={busy} className="studio-field w-full rounded-lg border p-3" value={label.fontId} onChange={(event) => setLabel({ ...label, fontId: event.target.value as TextLabel["fontId"] })}>{studioFonts.map((font) => <option key={font.id} value={font.id}>{font.name} · {font.style}</option>)}</select></label>
      <label className="block space-y-2 text-sm"><span>글상자 내용</span><textarea autoFocus required maxLength={1000} rows={4} disabled={busy} value={label.text} onChange={(event) => setLabel({ ...label, text: event.target.value })} className="studio-field w-full rounded-lg border p-3" placeholder="흐름을 설명하는 글을 입력하세요" /></label>
      <div className="flex gap-4"><label className="min-w-0 flex-1 space-y-2 text-sm"><span>글자 크기</span><input type="number" min={16} max={96} step={1} required disabled={busy} className="studio-field w-full rounded-lg border p-3" value={label.size} onChange={(event) => setLabel({ ...label, size: Number(event.target.value) })} /></label><label className="space-y-2 text-sm"><span className="block">글자 색</span><input type="color" disabled={busy} aria-label="글자 색" value={label.color} onChange={(event) => setLabel({ ...label, color: event.target.value })} className="h-12 w-16 rounded border bg-white p-1" /></label></div>
      <div className="rounded-lg border border-stone-200 bg-stone-50 p-4"><p className="mb-3 text-xs text-stone-500">미리보기{family ? "" : " · 글씨체 불러오는 중…"}</p><p className="whitespace-pre-wrap break-words" style={{ fontFamily: family ? `"${family}"` : undefined, fontSize: `${label.size}px`, lineHeight: 1.6, color: label.color }}>{label.text || "생각을 그리는 작업실\nClient → Server"}</p></div>
      <p className="text-xs leading-6 text-stone-500">넣은 뒤 캔버스에서 이동하거나 크기를 조절하세요. 다시 수정하려면 글상자를 선택하고 ‘선택 글상자 편집’을 누르세요.</p>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {onBlankTitle ? <button type="button" className="studio-button w-full" disabled={busy} onClick={onBlankTitle}>빈 제목 칸 만들고 펜으로 쓰기</button> : null}
      <button disabled={busy || !family || !label.text.trim()} className="studio-button studio-primary w-full">{busy ? "적용 중…" : applyLabel ?? (initial ? "글상자 수정 적용" : "캔버스에 글상자 넣기")}</button>
    </form>
  </section>;
}
