"use client";

import { useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, Excalidraw, convertToExcalidrawElements, exportToBlob, getCommonBounds, loadFromBlob, newElementWith, serializeAsJSON } from "@excalidraw/excalidraw";
import type { ExcalidrawFreeDrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData, ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";
import { getStudioClient } from "@/lib/studio/client";
import { saveDrawing } from "@/lib/studio/storage";
import type { Drawing } from "@/lib/studio/types";
import { readTextLabel, type TextLabel } from "@/lib/studio/text-label";
import { TextLabelPicker } from "./text-label-picker";
import { defaultPenWidth, hasPropertyControls, maxPenWidth, penWidthToStroke, strokeToPenWidth, storedLineWidth, titleOutline } from "@/lib/studio/canvas-controls";
import { useTouchPan } from "./use-touch-pan";
import { selectedHandwriting, unchangedHandwriting } from "@/lib/studio/handwriting";
import { StudioDisplay } from "./studio-display";
import { HandwritingPicker } from "./handwriting-picker";

function savedLineWidth() {
  try { return storedLineWidth(localStorage.getItem("imjw:studio:default-line-width")); } catch { return defaultPenWidth; }
}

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
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [canRecognize, setCanRecognize] = useState(false);
  const [handwriting, setHandwriting] = useState<{ image: string; strokes: ExcalidrawFreeDrawElement[] } | null>(null);
  const [labelEditor, setLabelEditor] = useState<{ id: string | null; initial: TextLabel | null; titleBox?: boolean } | null>(null);
  const [lineWidth, setLineWidth] = useState(savedLineWidth);
  const [lineWidthInput, setLineWidthInput] = useState(() => String(savedLineWidth()));
  const [propertiesHidden, setPropertiesHidden] = useState(false);
  const [hasPropertyTarget, setHasPropertyTarget] = useState(false);
  const [menuCollapsed, setMenuCollapsed] = useState(false);
  const touchPan = useTouchPan(api);
  const widthEditing = useRef(false);

  async function prepareHandwriting() {
    if (!api.current) return;
    const strokes = selectedHandwriting(api.current.getSceneElements(), api.current.getAppState().selectedElementIds);
    if (!strokes) { setMessage("선택 도구로 손글씨 획만 선택해주세요. 도형·이미지는 제외하고 한 문장씩 선택해주세요."); return; }
    setBusy(true); setMessage("");
    try {
      const snapshot = JSON.parse(JSON.stringify(strokes)) as ExcalidrawFreeDrawElement[];
      const blob = await exportToBlob({ elements: snapshot, files: {}, appState: { ...api.current.getAppState(), exportBackground: true, viewBackgroundColor: "#ffffff", exportWithDarkMode: false }, mimeType: "image/png", exportPadding: 24, maxWidthOrHeight: 1600 });
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("필기 미리보기를 만들지 못했습니다."));
        reader.onerror = () => reject(new Error("필기 미리보기를 만들지 못했습니다."));
        reader.readAsDataURL(blob);
      });
      setLabelEditor(null); setHandwriting({ image, strokes: snapshot });
    } catch { setMessage("필기 미리보기를 만들지 못했습니다. 선택 영역을 줄여 다시 시도해주세요."); }
    finally { setBusy(false); }
  }

  function applyHandwriting(label: TextLabel, rendered: { dataURL: string; width: number; height: number }) {
    if (!api.current || !handwriting) return;
    const elements = api.current.getSceneElements();
    if (!unchangedHandwriting(elements, handwriting.strokes)) throw new Error("인식 중 원래 필기가 바뀌었습니다. 닫고 다시 선택해주세요.");
    const [x, y] = getCommonBounds(handwriting.strokes);
    const file: BinaryFileData = { id: crypto.randomUUID() as BinaryFileData["id"], mimeType: "image/png", dataURL: rendered.dataURL as BinaryFileData["dataURL"], created: Date.now() };
    api.current.addFiles([file]);
    const replacement = convertToExcalidrawElements([{ type: "image", x, y, width: rendered.width, height: rendered.height, fileId: file.id, customData: { studioText: label, studioTextWidth: rendered.width, studioHandwritingOriginal: handwriting.strokes } }])[0];
    const ids = new Set(handwriting.strokes.map((stroke) => stroke.id));
    api.current.setActiveTool({ type: "selection" });
    api.current.updateScene({ elements: [...elements.map((element) => ids.has(element.id) ? newElementWith(element, { isDeleted: true }) : element), replacement], appState: { selectedElementIds: { [replacement.id]: true } }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    setHandwriting(null); markDirty();
  }

  useEffect(() => {
    if (!message || loading) return;
    const timer = window.setTimeout(() => setMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [message, loading]);

  function toggleProperties() {
    const hidden = !propertiesHidden;
    setPropertiesHidden(hidden);
    try { localStorage.setItem("imjw:studio:properties-hidden", hidden ? "1" : "0"); } catch { /* Optional preference. */ }
    api.current?.updateScene({ appState: { openMenu: hidden ? null : "shape", zenModeEnabled: false } });
  }

  function showToolProperties(type: "freedraw" | "rectangle" | "text") {
    api.current?.setActiveTool({ type });
    api.current?.updateScene({ appState: { openMenu: "shape", zenModeEnabled: false } });
  }

  function changeLineWidth(value: number) {
    if (!api.current || !Number.isFinite(value) || value < 0.1 || value > maxPenWidth) return;
    const width = penWidthToStroke(value);
    const selected = api.current.getAppState().selectedElementIds;
    let changed = false;
    const elements = api.current.getSceneElements().map((element) => {
      if (selected[element.id] && !element.isDeleted && element.type !== "image" && element.type !== "text" && element.strokeWidth !== width) {
        changed = true;
        return newElementWith(element, { strokeWidth: width });
      }
      return element;
    });
    api.current.updateScene({ elements, appState: { currentItemStrokeWidth: width }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    setLineWidth(strokeToPenWidth(width));
    if (changed) markDirty();
  }

  function rememberLineWidth() {
    if (!Number.isFinite(lineWidth) || lineWidth < 0.1 || lineWidth > maxPenWidth) {
      setMessage("기본 굵기는 0.1부터 5 사이로 선택해주세요."); return;
    }
    try {
      localStorage.setItem("imjw:studio:default-line-width", String(lineWidth));
      setMessage(`기본 굵기 ${lineWidth}을 저장했습니다. 이 기기에서 새로 그리는 펜과 도형에 적용됩니다.`);
    } catch { setMessage("기본 굵기를 저장하지 못했습니다. 브라우저 저장 공간을 확인해주세요."); }
  }

  function addTitleBox(label?: TextLabel, rendered?: { dataURL: string; width: number; height: number }) {
    if (!api.current) return;
    const state = api.current.getAppState();
    const width = Math.max(360, (rendered?.width ?? 160) + 48), height = 280;
    const x = -state.scrollX + state.width / state.zoom.value / 2 - width / 2;
    const y = -state.scrollY + state.height / state.zoom.value / 2 - height / 2;
    const strokeWidth = penWidthToStroke(Math.min(maxPenWidth, Math.max(0.1, lineWidth)));
    const groupId = crypto.randomUUID();
    const box = convertToExcalidrawElements([rendered
      ? { type: "rectangle", x, y, width, height, strokeWidth, roughness: 0, backgroundColor: "transparent", groupIds: [groupId] }
      : { type: "line", x: x + 24, y, width, height, points: titleOutline(width, height), strokeWidth, roughness: 0, groupIds: [groupId], customData: { studioPenTitleBox: true } }
    ])[0];
    const additions = [box];
    if (label && rendered) {
      const file: BinaryFileData = { id: crypto.randomUUID() as BinaryFileData["id"], mimeType: "image/png", dataURL: rendered.dataURL as BinaryFileData["dataURL"], created: Date.now() };
      api.current.addFiles([file]);
      additions.push(convertToExcalidrawElements([{ type: "image", x: x + 24, y: y - rendered.height / 2, width: rendered.width, height: rendered.height, fileId: file.id, groupIds: [groupId], customData: { studioText: label, studioTextWidth: rendered.width, studioTitleBox: box.id } }])[0]);
    }
    api.current.setActiveTool({ type: "selection" });
    api.current.updateScene({ elements: [...api.current.getSceneElements(), ...additions], appState: { selectedElementIds: Object.fromEntries(additions.map(element => [element.id, true])), selectedGroupIds: { [groupId]: true } }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    setLabelEditor(null); markDirty();
    if (!label) {
      api.current.setActiveTool({ type: "freedraw" });
      setMessage("윗선의 빈 칸에 펜으로 제목을 쓰세요. 박스는 선택 도구로 이동하거나 크기를 바꿀 수 있습니다.");
    }
  }

  function applyTextLabel(label: TextLabel, rendered: { dataURL: string; width: number; height: number }) {
    if (!api.current || !labelEditor) return;
    if (labelEditor.titleBox) { addTitleBox(label, rendered); return; }
    const elements = api.current.getSceneElements();
    const target = labelEditor.id ? elements.find((element) => element.id === labelEditor.id && !element.isDeleted) : null;
    if (labelEditor.id && (!target || target.type !== "image")) throw new Error("글상자가 삭제되었습니다. 새 글상자로 추가해주세요.");
    const file: BinaryFileData = { id: crypto.randomUUID() as BinaryFileData["id"], mimeType: "image/png", dataURL: rendered.dataURL as BinaryFileData["dataURL"], created: Date.now() };
    api.current.addFiles([file]);
    const state = api.current.getAppState();
    const oldWidth = target?.customData?.studioTextWidth;
    const scale = target && typeof oldWidth === "number" && oldWidth > 0 ? target.width / oldWidth : 1;
    const customData = { ...target?.customData, studioText: label, studioTextWidth: rendered.width };
    const replacement = target?.type === "image"
      ? newElementWith(target, { fileId: file.id, width: rendered.width * scale, height: rendered.height * scale, y: target.customData?.studioTitleBox ? target.y + target.height / 2 - rendered.height * scale / 2 : target.y, customData })
      : convertToExcalidrawElements([{ type: "image", x: -state.scrollX + state.width / state.zoom.value / 2 - rendered.width / 2, y: -state.scrollY + state.height / state.zoom.value / 2 - rendered.height / 2, width: rendered.width, height: rendered.height, fileId: file.id, customData }])[0];
    const container = target?.customData?.studioTitleBox;
    const updatedElements = target ? elements.map((element) => {
      if (element.id === target.id) return replacement;
      if (element.id === container && element.type === "rectangle" && !element.isDeleted && element.angle === 0 && target.angle === 0) {
        const required = replacement.x - element.x + replacement.width + 24;
        if (required > element.width) return newElementWith(element, { width: required });
      }
      return element;
    }) : [...elements, replacement];
    api.current.updateScene({ elements: updatedElements, appState: { selectedElementIds: { [replacement.id]: true } }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    api.current.setActiveTool({ type: "selection" });
    setLabelEditor(null); markDirty();
  }

  useEffect(() => {
    let active = true;
    if (drawing) {
      void (async () => {
        try {
          const { data, error } = await getStudioClient()!.storage.from("studio").download(drawing.scene_path);
          if (error) throw error;
          const restored = await loadFromBlob(data!, null, null);
          if (active) { setInitial({ ...restored, appState: { ...restored.appState, currentItemStrokeWidth: penWidthToStroke(savedLineWidth()), currentItemRoughness: 0, currentItemFontSize: 16, penMode: true } }); setLoading(false); }
        } catch {
          if (active) setMessage("그림을 불러오지 못했습니다. 연결을 확인하고 다시 열어주세요.");
        }
      })();
    }
    return () => { active = false; };
  }, [drawing]);

  useEffect(() => {
    try {
      const preference = localStorage.getItem("imjw:studio:properties-hidden");
      setPropertiesHidden(preference === null ? window.matchMedia("(pointer: coarse)").matches : preference === "1");
      setMenuCollapsed(localStorage.getItem("imjw:studio:menu-collapsed") === "1");
    } catch { /* Keep the settings available if browser storage is disabled. */ }
  }, []);

  function toggleMenu() {
    setMenuCollapsed((collapsed) => {
      try { localStorage.setItem("imjw:studio:menu-collapsed", collapsed ? "0" : "1"); } catch { /* Optional preference. */ }
      return !collapsed;
    });
    // Refresh coordinates after the canvas grows/shrinks, including on iPad.
    requestAnimationFrame(() => api.current?.refresh());
  }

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
      api.current.setActiveTool({ type: "selection" });
      api.current.updateScene({ elements: [...api.current.getSceneElements(), ...elements], appState: { selectedElementIds: { [elements[0].id]: true } }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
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
      {menuCollapsed ? <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 px-3 py-1">
        <button className="studio-button" aria-expanded={false} aria-controls="studio-top-menu" onClick={toggleMenu}>메뉴 펼치기</button>
        <StudioDisplay />
        <span className="truncate text-xs text-stone-500">{dirty ? "저장하지 않음" : "저장됨"}</span>
        <button className="studio-button studio-primary" disabled={busy || loading} onClick={() => void save()}>{busy ? "저장 중…" : "그림 저장"}</button>
      </div> : null}
      <div id="studio-top-menu" hidden={menuCollapsed} className="shrink-0">
      <header className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">
        <StudioDisplay />
        <button className="studio-button" aria-expanded={true} aria-controls="studio-top-menu" onClick={toggleMenu}>상단 메뉴 접기</button>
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
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 px-3 py-2">
        <button className="studio-button" disabled={loading} aria-expanded={!propertiesHidden} aria-controls="studio-canvas" onClick={toggleProperties}>{propertiesHidden ? "설정 펼치기" : "설정 접기"}</button>
        <button className="studio-button" disabled={busy || loading} onClick={() => { setHandwriting(null); setLabelEditor({ id: null, initial: null }); }}>＋ 글상자 · 글씨체</button>
        <button className="studio-button" disabled={busy || loading} onClick={() => { setHandwriting(null); setLabelEditor({ id: null, titleBox: true, initial: { version: 1, text: "", fontId: "nanumgothic", size: 20, color: "#1c1917", background: "#ffffff" } }); }}>＋ 제목 박스</button>
        <button className="studio-button" disabled={busy || loading || !canRecognize} onClick={() => void prepareHandwriting()}>선택 필기 정리</button>
        <button className="studio-button" disabled={busy || loading || !selectedLabel} onClick={() => {
          const element = api.current?.getSceneElements().find((item) => item.id === selectedLabel && !item.isDeleted);
          const label = readTextLabel(element?.customData);
          if (element && label) { setHandwriting(null); setLabelEditor({ id: element.id, initial: label }); }
        }}>선택 글상자 편집</button>
        <label className="flex items-center gap-2 text-sm"><span>펜·도형 선 굵기</span><input aria-label="선 굵기 슬라이더" type="range" min="0.1" max="5" step="0.1" value={Math.min(maxPenWidth, Math.max(0.1, lineWidth))} disabled={busy || loading} onChange={(event) => changeLineWidth(Number(event.target.value))} className="w-28 accent-orange-600" /><input aria-label="선 굵기 숫자" type="number" min="0.1" max="5" step="0.1" value={lineWidthInput} disabled={busy || loading} onFocus={() => { widthEditing.current = true; }} onBlur={() => { widthEditing.current = false; setLineWidthInput(String(lineWidth)); }} onChange={(event) => { setLineWidthInput(event.target.value); if (event.target.value) changeLineWidth(Number(event.target.value)); }} className="studio-field w-20 rounded border px-2 py-1" /></label>
        <button className="studio-button" disabled={busy || loading} onClick={rememberLineWidth}>기본 굵기 저장</button>
        <span className="text-xs text-stone-500">선택한 선·도형에도 적용 · 기본값은 이 기기에 저장<br />필기 도구: 손가락으로 화면 이동 · 선택 도구: 손가락으로 선택·이동</span>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto border-b border-stone-200 px-3 py-2">
        <span className="shrink-0 text-xs text-stone-500">아이콘 추가</span>
        {["aws", "ncp", "azure", "kubernetes", "docker", "postgresql", "mysql", "terraform", "prometheus", "grafana"].map((name) => <button key={name} disabled={busy || loading} className="shrink-0 rounded border border-stone-200 px-2 py-1 text-xs hover:bg-stone-100 disabled:opacity-50" onClick={() => void addIcon(name)}>{name}</button>)}
      </div>
      </div>
      {message ? <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-orange-50 px-4 py-2 text-sm" role="status"><p>{message}</p><button className="shrink-0 rounded px-2 py-1 text-stone-700" aria-label="안내 메시지 닫기" onClick={() => setMessage("")}>✕</button></div> : null}
      <div id="studio-canvas" className={`studio-canvas relative min-h-0 flex-1 ${propertiesHidden ? "studio-properties-hidden" : ""}`} {...touchPan}>
        {loading ? <p className="p-8">그림을 불러오고 있습니다…</p> : (
          <Excalidraw
            excalidrawAPI={(instance) => { api.current = instance; }}
            initialData={initial ?? { appState: { viewBackgroundColor: "#ffffff", currentItemStrokeWidth: penWidthToStroke(savedLineWidth()), currentItemRoughness: 0, currentItemFontSize: 16, penMode: true } }}
            langCode="ko-KR"
            theme="light"
            onChange={(elements, appState) => {
              const selected = elements.filter((element) => !element.isDeleted && appState.selectedElementIds[element.id]);
              setCanRecognize(Boolean(selectedHandwriting(elements, appState.selectedElementIds)));
              setHasPropertyTarget(hasPropertyControls(appState.activeTool.type, selected.length, Boolean(appState.editingTextElement)));
              const textImage = selected.find(element => element.type === "image" && readTextLabel(element.customData));
              const titleGroup = textImage && typeof textImage.customData?.studioTitleBox === "string" && selected.every(element => element.id === textImage.id || element.id === textImage.customData?.studioTitleBox);
              setSelectedLabel(textImage && (selected.length === 1 || titleGroup) ? textImage.id : null);
              const strokeElement = selected.find((element) => element.type !== "text" && element.type !== "image");
              const displayedWidth = strokeToPenWidth(strokeElement?.strokeWidth ?? appState.currentItemStrokeWidth);
              setLineWidth(displayedWidth);
              if (!widthEditing.current) setLineWidthInput(String(displayedWidth));
              const signature = JSON.stringify(elements.map((element) => [element.id, element.version, element.isDeleted]));
              if (baseline.current !== null && baseline.current !== signature) markDirty();
              baseline.current = signature;
            }}
          />
        )}
        {!loading && !propertiesHidden && !hasPropertyTarget ? <section aria-label="그리기 설정" className="absolute left-3 top-20 z-20 w-52 space-y-3 rounded-xl border border-stone-200 bg-white p-4 text-sm shadow-lg">
          <h2 className="font-semibold">그리기 설정</h2><p className="text-xs leading-5 text-stone-500">도구를 고르거나 캔버스에서 그림을 선택하면 설정이 표시됩니다.</p>
          <div className="flex flex-wrap gap-2"><button className="studio-button" onClick={() => showToolProperties("freedraw")}>펜 설정</button><button className="studio-button" onClick={() => showToolProperties("rectangle")}>도형 설정</button><button className="studio-button" onClick={() => showToolProperties("text")}>텍스트 설정</button></div>
        </section> : null}
        {labelEditor ? <TextLabelPicker initial={labelEditor.initial} heading={labelEditor.titleBox ? "제목 있는 박스" : undefined} applyLabel={labelEditor.titleBox ? "제목 박스 넣기" : undefined} notice={labelEditor.titleBox ? "제목이 윗선 위에 놓인 박스를 만듭니다. 박스와 제목은 함께 이동합니다. 펜으로 쓰려면 아래의 빈 제목 칸을 선택하세요." : undefined} onBlankTitle={labelEditor.titleBox ? () => addTitleBox() : undefined} onApply={applyTextLabel} onClose={() => setLabelEditor(null)} /> : null}
        {handwriting ? <HandwritingPicker image={handwriting.image} onApply={applyHandwriting} onClose={() => setHandwriting(null)} /> : null}
      </div>
    </div>
  );
}
