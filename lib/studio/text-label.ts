export const studioFonts = [
  { id: "nanumgothic", name: "나눔고딕", style: "깔끔한 고딕", file: "NanumGothic-Regular" },
  { id: "nanummyeongjo", name: "나눔명조", style: "책 같은 명조", file: "NanumMyeongjo-Regular" },
  { id: "gowundodum", name: "고운돋움", style: "부드러운 고딕", file: "GowunDodum-Regular" },
  { id: "gaegu", name: "개구", style: "편안한 손글씨", file: "Gaegu-Regular" },
  { id: "himelody", name: "하이멜로디", style: "가벼운 손글씨", file: "HiMelody-Regular" },
  { id: "dongle", name: "동글", style: "둥근 글씨", file: "Dongle-Regular" },
] as const;

export type TextLabel = {
  version: 1;
  background?: "#ffffff";
  text: string;
  fontId: typeof studioFonts[number]["id"];
  size: number;
  color: string;
};

export function readTextLabel(customData?: Record<string, unknown>): TextLabel | null {
  const value = customData?.studioText as Partial<TextLabel> | undefined;
  if (!value || (value.background !== undefined && value.background !== "#ffffff") || value.version !== 1 || typeof value.text !== "string" || !value.text.trim() || value.text.length > 1000
    || !studioFonts.some((font) => font.id === value.fontId)
    || typeof value.size !== "number" || !Number.isFinite(value.size) || value.size < 16 || value.size > 96
    || typeof value.color !== "string" || !/^#[0-9a-f]{6}$/i.test(value.color)) return null;
  return value as TextLabel;
}

const loads = new Map<string, Promise<string>>();
export function loadStudioFont(id: TextLabel["fontId"]) {
  const existing = loads.get(id);
  if (existing) return existing;
  const font = studioFonts.find((item) => item.id === id)!;
  const family = `Studio-${id}`;
  const promise = new FontFace(family, `url(/fonts/studio/${id}/${font.file}.woff2)`).load().then((face) => {
    document.fonts.add(face);
    return family;
  }).catch((error) => { loads.delete(id); throw error; });
  loads.set(id, promise);
  return promise;
}

// Rasterize only the label. Its editable content/settings stay in customData,
// while Excalidraw's image pipeline keeps PNG exports identical on every device.
export async function renderTextLabel(label: TextLabel) {
  if (!readTextLabel({ studioText: label })) throw new Error("글상자 내용을 확인해주세요.");
  const family = await loadStudioFont(label.fontId);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("이 브라우저에서는 글상자를 만들 수 없습니다.");
  context.font = `${label.size}px "${family}"`;
  const lines: string[] = [];
  for (const paragraph of label.text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = "";
    for (const char of Array.from(paragraph)) {
      if (line && context.measureText(line + char).width > 1200) { lines.push(line); line = ""; }
      line += char;
    }
    lines.push(line);
  }
  const padding = label.size;
  const width = Math.ceil(Math.max(...lines.map((line) => context.measureText(line).width), label.size) + padding * 2);
  const height = Math.ceil(lines.length * label.size * 1.6 + padding * 2);
  if (height > 4000) throw new Error("글상자가 너무 깁니다. 여러 글상자로 나눠주세요.");
  const scale = Math.min(2, 4096 / Math.max(width, height));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  if (label.background) { context.fillStyle = label.background; context.fillRect(0, 0, canvas.width, canvas.height); }
  context.scale(scale, scale);
  context.font = `${label.size}px "${family}"`;
  context.textBaseline = "top";
  context.fillStyle = label.color;
  lines.forEach((line, index) => context.fillText(line, padding, padding + index * label.size * 1.6));
  return { dataURL: canvas.toDataURL("image/png"), width, height };
}
