"use client";

import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { canvasPointerAction, touchViewport, type TouchPoint, type Viewport } from "@/lib/studio/canvas-controls";

export function useTouchPan(api: RefObject<ExcalidrawImperativeAPI | null>) {
  const touches = useRef(new Map<number, TouchPoint>());
  const pen = useRef(new Set<number>());
  const blocked = useRef(false);
  const origin = useRef<{ points: TouchPoint[]; view: Viewport } | null>(null);
  useEffect(() => {
    const releasePen = (event: globalThis.PointerEvent) => { pen.current.delete(event.pointerId); };
    const clear = () => { pen.current.clear(); touches.current.clear(); blocked.current = false; origin.current = null; };
    window.addEventListener("pointerup", releasePen, true);
    window.addEventListener("pointercancel", releasePen, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("pointerup", releasePen, true);
      window.removeEventListener("pointercancel", releasePen, true);
      window.removeEventListener("blur", clear);
    };
  }, []);
  const reset = () => {
    const state = api.current?.getAppState();
    origin.current = state ? { points: [...touches.current.values()], view: { scrollX: state.scrollX, scrollY: state.scrollY, zoom: state.zoom.value } } : null;
  };
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const stop = (event: PointerEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); };
  return {
    onPointerDownCapture(event: PointerEvent<HTMLDivElement>) {
      // Toolbar/form touches keep normal behaviour. Only the drawing canvas pans.
      if (!(event.target instanceof HTMLCanvasElement) || !api.current) return;
      if (event.pointerType === "pen") {
        pen.current.add(event.pointerId);
        if (touches.current.size) blocked.current = true;
        return;
      }
      if (event.pointerType !== "touch") return;
      // Selection must reach Excalidraw for hit testing, dragging and resize.
      // Writing tools retain finger navigation; palms never become selections.
      if (canvasPointerAction("touch", pen.current.size, blocked.current, api.current.getAppState().activeTool.type) === "native") return;
      stop(event);
      touches.current.set(event.pointerId, point(event));
      if (pen.current.size) blocked.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      reset();
    },
    onPointerMoveCapture(event: PointerEvent<HTMLDivElement>) {
      if (!touches.current.has(event.pointerId)) return;
      stop(event);
      touches.current.set(event.pointerId, point(event));
      if (canvasPointerAction(event.pointerType, pen.current.size, blocked.current) !== "pan" || !origin.current || !api.current) return;
      const next = touchViewport(origin.current.points, [...touches.current.values()], origin.current.view);
      const state = api.current.getAppState();
      api.current.updateScene({ appState: { scrollX: next.scrollX, scrollY: next.scrollY, zoom: { ...state.zoom, value: next.zoom as typeof state.zoom.value } } });
    },
    onPointerUpCapture(event: PointerEvent<HTMLDivElement>) {
      pen.current.delete(event.pointerId);
      if (touches.current.delete(event.pointerId)) { stop(event); reset(); }
      if (!touches.current.size) { blocked.current = false; origin.current = null; }
    },
    onPointerCancelCapture(event: PointerEvent<HTMLDivElement>) {
      pen.current.delete(event.pointerId);
      if (touches.current.delete(event.pointerId)) { stop(event); reset(); }
      if (!touches.current.size) { blocked.current = false; origin.current = null; }
    },
  };
}
