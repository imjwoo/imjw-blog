"use client";

import dynamic from "next/dynamic";

export const DrawingEditor = dynamic(() => import("./drawing-editor"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center">그림 도구를 준비하고 있습니다…</div>,
});
