"use client";

import { useEffect, useRef, useState } from "react";
import { Excalidraw, convertToExcalidrawElements, exportToBlob, loadFromBlob, serializeAsJSON } from "@excalidraw/excalidraw";
import type { BinaryFileData, ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";
import { getStudioClient } from "@/lib/studio/client";
import { saveDrawing } from "@/lib/studio/storage";
import type { Drawing } from "@/lib/studio/types";

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DrawingEditor({ drawing, onClose, onSaved, onPlace }: {
  drawing: Drawing | null;
  onClose: () => void;
  onSaved: (drawing: Drawing) => void;
  onPlace: (drawing: Drawing) => void;
}) {
  const api = useRef<ExcalidrawImperativeAPI | null>(null);
  const current = useRef(drawing);
  const baseline = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const [title, setTitle] = useState(drawing?.title ?? "이름 없는 그림");
  const [initial, setInitial] = useState<ExcalidrawInitialDataState | null>(null);
  const [loading, setLoading] = useState(Boolean(drawing));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (drawing) {
      void (async () => {
        try {
          const { data, error } = await getStudioClient()!.storage.from("studio").download(drawing.scene_path);
          if (error) throw error;
          const restored = await loadFromBlob(data!, null, null);
          if (active) { setInitial(restored); setLoading(false); }
        } catch {
          if (active) setMessage("그림을 불러오지 못했습니다. 연결을 확인하고 다시 열어주세요.");
        }
      })();
    }
    return () => { active = false; };
  }, [drawing]);

  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);

  const markDirty = () => { dirtyRef.current = true; setDirty(true); };
  const sceneBlob = () => {
    if (!api.current) throw new Error("편집기를 준비하고 있습니다.");
    return new Blob([serializeAsJSON(api.current.getSceneElements(), api.current.getAppState(), api.current.getFiles(), "local")], { type: "application/json" });
  };
  const pngBlob = async () => {
    if (!api.current) throw new Error("편집기를 준비하고 있습니다.");
    if (!api.current.getSceneElements().some((element) => !element.isDeleted)) throw new Error("그림을 먼저 그려주세요.");
    return exportToBlob({
      elements: api.current.getSceneElements(), files: api.current.getFiles(),
      appState: { ...api.current.getAppState(), exportBackground: true, viewBackgroundColor: "#ffffff", exportWithDarkMode: false },
      mimeType: "image/png", exportPadding: 32, maxWidthOrHeight: 3200,
    });
  };

  async function addIcon(name: string) {
    if (!api.current) return;
    try {
      const response = await fetch(`/images/tech/${name}.svg`);
      if (!response.ok) throw new Error();
      const svg = await response.text();
      const bytes = new TextEncoder().encode(svg);
      const dataURL = `data:image/svg+xml;base64,${btoa(String.fromCharCode(...bytes))}`;
      const file: BinaryFileData = { id: crypto.randomUUID() as BinaryFileData["id"], mimeType: "image/svg+xml", dataURL: dataURL as BinaryFileData["dataURL"], created: Date.now() };
      const state = api.current.getAppState();
      const x = -state.scrollX + (state.width / state.zoom.value) / 2 - 40;
      const y = -state.scrollY + (state.height / state.zoom.value) / 2 - 40;
      api.current.addFiles([file]);
      const elements = convertToExcalidrawElements([{ type: "image", x, y, width: 80, height: 80, fileId: file.id }]);
      api.current.updateScene({ elements: [...api.current.getSceneElements(), ...elements] });
      markDirty();
    } catch { setMessage("아이콘을 불러오지 못했습니다."); }
  }

  async function save(place = false) {
    setBusy(true); setMessage("");
    try {
      const scene = sceneBlob();
      const png = await pngBlob();
      const saved = await saveDrawing(current.current, title, scene, png);
      current.current = saved;
      // Only mark clean when nothing changed during the network request.
      const unchanged = await scene.text() === await sceneBlob().text();
      if (unchanged) { dirtyRef.current = false; setDirty(false); }
      onSaved(saved);
      setMessage(unchanged ? "그림을 저장했습니다. 공개 글의 그림은 바뀌지 않습니다." : "저장 중 추가한 변경은 다시 저장해주세요.");
      if (place && unchanged) onPlace(saved);
    } catch (error) { setMessage(error instanceof Error ? error.message : "저장에 실패했습니다. 다시 시도해주세요."); }
    finally { setBusy(false); }
  }

  return (
    <div className="studio-surface fixed inset-0 z-[60] flex flex-col bg-white text-stone-900">
      <header className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">
        <button className="studio-button" disabled={busy} onClick={() => {
          if (!dirtyRef.current || window.confirm("저장하지 않은 변경이 있습니다. 닫을까요?")) onClose();
        }}>← 작업실</button>
        <input aria-label="그림 제목" disabled={busy} maxLength={200} className="studio-field min-w-0 flex-1 rounded border border-stone-300 px-3 py-2" value={title} onChange={(e) => { setTitle(e.target.value); markDirty(); }} />
        <span className="text-xs text-stone-500">{dirty ? "저장하지 않음" : "저장됨"}</span>
        <button className="studio-button" disabled={busy || loading} onClick={() => {
          try { download(sceneBlob(), `${title}.excalidraw`); } catch { setMessage("편집기를 준비하고 있습니다."); }
        }}>원본 다운로드</button>
        <button className="studio-button" disabled={busy || loading} onClick={() => void pngBlob().then((blob) => download(blob, `${title}.png`)).catch((error) => setMessage(error.message))}>PNG</button>
        <button className="studio-button" disabled={busy || loading} onClick={() => void save()}>그림 저장</button>
        <button className="studio-button studio-primary" disabled={busy || loading} onClick={() => void save(true)}>저장하고 게시 위치 선택</button>
      </header>
      <div className="flex items-center gap-2 overflow-x-auto border-b border-stone-200 px-3 py-2">
        <span className="shrink-0 text-xs text-stone-500">아이콘 추가</span>
        {["aws", "ncp", "azure", "kubernetes", "docker", "postgresql", "mysql", "terraform", "prometheus", "grafana"].map((name) => <button key={name} disabled={busy || loading} className="shrink-0 rounded border border-stone-200 px-2 py-1 text-xs hover:bg-stone-100 disabled:opacity-50" onClick={() => void addIcon(name)}>{name}</button>)}
      </div>
      {message ? <p className="border-b border-stone-200 bg-orange-50 px-4 py-2 text-sm" role="status">{message}</p> : null}
      <div className="min-h-0 flex-1">
        {loading ? <p className="p-8">그림을 불러오고 있습니다…</p> : (
          <Excalidraw
            excalidrawAPI={(instance) => { api.current = instance; }}
            initialData={initial ?? { appState: { viewBackgroundColor: "#ffffff" } }}
            langCode="ko-KR"
            theme="light"
            onChange={(elements) => {
              const signature = JSON.stringify(elements.map((element) => [element.id, element.version, element.isDeleted]));
              if (baseline.current !== null && baseline.current !== signature) markDirty();
              baseline.current = signature;
            }}
          />
        )}
      </div>
    </div>
  );
}
