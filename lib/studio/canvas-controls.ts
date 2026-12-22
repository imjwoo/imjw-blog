export const defaultPenWidth = 2;
export const maxPenWidth = 5;
export function penWidthToStroke(value: number) { return Math.round(value * 20) / 100; }
export function strokeToPenWidth(value: number) { return Math.round(value * 50) / 10; }
export function canvasPointerAction(type: string, activePens: number, blocked: boolean, tool = "freedraw") {
  if (type !== "touch") return "native";
  if (activePens || blocked) return "ignore";
  return tool === "selection" ? "native" : "pan";
}
export function hasPropertyControls(tool: string, selectedCount: number, editingText = false) {
  return selectedCount > 0 || editingText || !["selection", "eraser", "hand", "laser", "custom"].includes(tool);
}

export type TouchPoint = { x: number; y: number };
export type Viewport = { scrollX: number; scrollY: number; zoom: number };
export function touchViewport(start: TouchPoint[], next: TouchPoint[], view: Viewport): Viewport {
  if (!start.length || start.length !== next.length) return view;
  const center = (points: TouchPoint[]) => ({ x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length });
  const before = center(start), after = center(next);
  let zoom = view.zoom;
  if (start.length === 2) {
    const distance = (points: TouchPoint[]) => Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
    if (distance(start) > 1) zoom = Math.max(0.1, Math.min(30, view.zoom * distance(next) / distance(start)));
  }
  return { zoom, scrollX: view.scrollX + after.x / zoom - before.x / view.zoom, scrollY: view.scrollY + after.y / zoom - before.y / view.zoom };
}

export function storedLineWidth(value: string | null) {
  const width = value === null || !value.trim() ? NaN : Number(value);
  return Number.isFinite(width) && width >= 0.1 && width <= maxPenWidth ? Math.round(width * 10) / 10 : defaultPenWidth;
}

// Open outline with a title gap. The native line remains movable and resizable.
export function titleOutline(width: number, height: number, gap = 160): [number, number][] {
  const start = 24, end = Math.min(width - 24, start + gap);
  return [[0, 0], [-start, 0], [-start, height], [width - start, height], [width - start, 0], [end - start, 0]];
}
