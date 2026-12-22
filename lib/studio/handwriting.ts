import type { ExcalidrawElement, ExcalidrawFreeDrawElement } from "@excalidraw/excalidraw/element/types";

export function selectedHandwriting(elements: readonly ExcalidrawElement[], selected: Readonly<Record<string, boolean>>) {
  const strokes = elements.filter((element) => !element.isDeleted && selected[element.id]);
  if (!strokes.length || strokes.some((element) => element.type !== "freedraw")) return null;
  if (strokes.length > 400 || strokes.reduce((sum, element) => sum + (element.type === "freedraw" ? element.points.length : 0), 0) > 40000) return null;
  return strokes as ExcalidrawFreeDrawElement[];
}

export function unchangedHandwriting(current: readonly ExcalidrawElement[], snapshot: readonly ExcalidrawFreeDrawElement[]) {
  return snapshot.length > 0 && snapshot.every((original) => current.some((element) => element.id === original.id && element.version === original.version && !element.isDeleted));
}

export function recognitionText(value: unknown) {
  if (typeof value !== "string") throw new Error("인식 결과를 확인할 수 없습니다. 다시 시도해주세요.");
  const text = value.replace(/\r\n?/g, "\n").trim();
  if (!text) throw new Error("글씨를 인식하지 못했습니다. 글자 부분만 선택해서 다시 시도해주세요.");
  if (text.length > 1000) throw new Error("인식한 글이 너무 깁니다. 한 문장씩 나눠 선택해주세요.");
  return text;
}
