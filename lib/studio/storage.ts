import { getStudioClient } from "./client";
import type { Drawing } from "./types";

export async function removeDrawingFiles(id: string) {
  const client = getStudioClient();
  if (!client) throw new Error("작업실 연결 설정이 필요합니다.");
  const files: string[] = [];
  // List before removing so pagination never skips objects as the folder shrinks.
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client.storage.from("studio").list(id, { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    files.push(...data.map((item) => `${id}/${item.name}`));
    if (data.length < 100) break;
  }
  for (let offset = 0; offset < files.length; offset += 100) {
    const { error } = await client.storage.from("studio").remove(files.slice(offset, offset + 100));
    if (error) throw error;
  }
}

export async function deleteDrawing(drawing: Drawing) {
  const client = getStudioClient();
  if (!client) throw new Error("작업실 연결 설정이 필요합니다.");
  // The FK cascades placements and public snapshots in this single transaction.
  const { data, error } = await client.from("studio_drawings").delete()
    .eq("id", drawing.id).eq("revision", drawing.revision).select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("다른 기기에서 수정되었거나 이미 삭제된 그림입니다. 목록을 새로고침해주세요.");
  try { await removeDrawingFiles(drawing.id); return { filesRemoved: true }; }
  catch { return { filesRemoved: false }; }
}

export async function saveDrawing(previous: Drawing | null, title: string, scene: Blob, preview: Blob) {
  const client = getStudioClient();
  if (!client) throw new Error("작업실 연결 설정이 필요합니다.");
  if (!title.trim() || title.trim().length > 200) throw new Error("제목을 1~200자로 입력해주세요.");
  if (scene.size > 20 * 1024 * 1024 || preview.size > 20 * 1024 * 1024) {
    throw new Error("그림 파일은 각각 20MB 이하로 저장해주세요.");
  }
  const id = previous?.id ?? crypto.randomUUID();
  const prefix = `${id}/${crypto.randomUUID()}`;
  const scenePath = `${prefix}.json`;
  const previewPath = `${prefix}.png`;
  const uploaded: string[] = [];
  let commitAttempted = false;
  try {
    for (const [filePath, blob] of [[scenePath, scene], [previewPath, preview]] as const) {
      const { error } = await client.storage.from("studio").upload(filePath, blob, { upsert: false });
      if (error) throw error;
      uploaded.push(filePath);
    }
    const row = {
      id, title: title.trim(), scene_path: scenePath, preview_path: previewPath,
      revision: (previous?.revision ?? 0) + 1, updated_at: new Date().toISOString(),
    };
    const query = previous
      ? client.from("studio_drawings").update(row).eq("id", id).eq("revision", previous.revision)
      : client.from("studio_drawings").insert(row);
    commitAttempted = true;
    const { data, error } = await query.select().maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("다른 기기에서 수정된 그림입니다. 원본 파일을 내려받은 뒤 최신 그림을 다시 열어주세요.");
    return data as Drawing;
  } catch (error) {
    // Never remove old revisions: a published placement may still reference them.
    // A lost response can follow a successful commit. Keep files in that case.
    if (!commitAttempted && uploaded.length) await client.storage.from("studio").remove(uploaded);
    throw error;
  }
}
