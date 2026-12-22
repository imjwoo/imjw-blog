"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { getStudioClient } from "@/lib/studio/client";
import { recognitionText } from "@/lib/studio/handwriting";
import { renderTextLabel, type TextLabel } from "@/lib/studio/text-label";
import { TextLabelPicker } from "./text-label-picker";

export function HandwritingPicker({ image, onApply, onClose }: {
  image: string;
  onApply: (label: TextLabel, rendered: Awaited<ReturnType<typeof renderTextLabel>>) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  if (text !== null) return <TextLabelPicker initial={{ version: 1, text, fontId: "nanumgothic", size: 20, color: "#1c1917" }} heading="인식 결과 확인" applyLabel="필기를 글씨체로 바꾸기" notice="틀린 글자가 있으면 수정해주세요. 적용을 누르기 전에는 원래 필기가 바뀌지 않습니다. 적용 후에는 실행 취소로 되돌릴 수 있습니다." onApply={onApply} onClose={onClose} />;

  return <section role="dialog" aria-modal="true" aria-label="손글씨 정리" className="studio-surface absolute bottom-3 right-3 top-3 z-[80] w-[min(400px,calc(100%-24px))] space-y-4 overflow-y-auto rounded-xl border border-stone-300 bg-white p-5 text-stone-900 shadow-xl">
    <div className="flex items-center justify-between"><h2 className="font-semibold">손글씨 정리</h2><button className="studio-button" onClick={() => { request.current?.abort(); onClose(); }}>닫기</button></div>
    <p className="text-sm leading-6">선택한 필기의 한글·영어를 인식한 다음 원하는 글씨체로 바꿉니다.</p>
    <Image src={image} alt="인식할 선택 필기 미리보기" width={1600} height={1000} unoptimized className="h-auto max-h-64 w-full rounded border bg-white object-contain" />
    <p className="text-xs leading-6 text-stone-500">‘글씨 인식’을 누르면 위 필기 이미지만 OpenAI로 전송하며 연결한 API의 사용 요금이 발생할 수 있습니다. 글 전체나 다른 그림은 보내지 않습니다. 인식 결과를 확인하고 수정한 뒤 적용하세요.</p>
    {error ? <p role="alert" className="rounded bg-orange-50 p-3 text-sm leading-6">{error}</p> : null}
    <button className="studio-button studio-primary w-full" disabled={busy} onClick={async () => {
      setBusy(true); setError("");
      request.current = new AbortController();
      try {
        const client = getStudioClient();
        if (!client) throw new Error("작업실 연결을 확인해주세요.");
        const { data, error: failure } = await client.functions.invoke("recognize-handwriting", { body: { image }, signal: request.current.signal, timeout: 45000 });
        if (failure) {
          let detail: { error?: string } | null = null;
          if (failure.context instanceof Response) detail = await failure.context.json().catch(() => null);
          throw new Error(detail?.error || "필기를 인식하지 못했습니다. 인식 서비스 연결과 로그인 상태를 확인해주세요.");
        }
        if (!request.current.signal.aborted) setText(recognitionText(data?.text));
      } catch (reason) {
        if (!request.current?.signal.aborted) setError(reason instanceof Error ? reason.message : "인식에 실패했습니다. 다시 시도해주세요.");
      } finally { if (!request.current?.signal.aborted) setBusy(false); }
    }}>{busy ? "글씨 인식 중…" : "글씨 인식"}</button>
    <p className="text-xs leading-6 text-stone-500">도형이나 화살표가 섞이지 않도록 글씨 부분만 선택하세요. 닫으면 원래 필기를 그대로 유지합니다.</p>
  </section>;
}
