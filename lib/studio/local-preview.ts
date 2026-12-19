import type { BlogPost } from "@/data/site";
import type { Placement } from "./types";

export const localStudioPreview = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_STUDIO_LOCAL_PREVIEW === "1";
export const localPlacementEvent = "studio-local-placements";
const key = "imjw:studio:local-placements:v1";

export const localStudioPost: BlogPost = {
  slug: "local-drawing-playground", title: "로컬 그림 연습장", date: "2026-12-19",
  excerpt: "작업실에서 그림을 저장한 뒤 원하는 문단 아래에 넣어보세요. 이 연습 글과 배치는 실제 블로그에 게시되지 않습니다.",
  category: "로컬 연습", tags: [], toc: [],
  content: [
    { type: "paragraph", sourceId: "local-paragraph-1", text: "클라이언트가 요청을 보내면 서버가 요청을 받는다. 이 문단 아래에 요청 흐름 그림을 넣어보자." },
    { type: "paragraph", sourceId: "local-paragraph-2", text: "서버는 필요한 데이터를 조회하고 응답을 만든다. 이 문단 아래에는 서버 내부 처리 과정을 그려 넣을 수 있다." },
    { type: "paragraph", sourceId: "local-paragraph-3", text: "응답이 클라이언트로 돌아오면 하나의 요청 흐름이 끝난다." },
  ],
};

export function readLocalPlacements(): Placement[] {
  if (!localStudioPreview || typeof window === "undefined") return [];
  try {
    const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(rows) ? rows.filter((row) => row && ["id", "post_slug", "anchor_id", "drawing_id", "preview_path", "caption"].every((field) => typeof row[field] === "string")) : [];
  } catch { return []; }
}

export function writeLocalPlacements(rows: Placement[]) {
  if (!localStudioPreview) throw new Error("로컬 미리보기에서만 사용할 수 있습니다.");
  localStorage.setItem(key, JSON.stringify(rows));
  window.dispatchEvent(new Event(localPlacementEvent));
}
