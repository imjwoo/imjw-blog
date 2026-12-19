import type { PublishedDrawing } from "./types";

// A successful empty response is authoritative: never resurrect a static backup.
export function visiblePublications(live: PublishedDrawing[] | null, backup: PublishedDrawing[]) {
  return live ?? backup;
}

export function matchingBackup(item: PublishedDrawing, backup: PublishedDrawing[]) {
  return backup.find((candidate) => candidate.id === item.id && candidate.previewPath && candidate.previewPath === item.previewPath);
}

export const publicationEvent = "studio-publications-changed";
export function notifyPublicationChange(slug: string) {
  window.dispatchEvent(new CustomEvent(publicationEvent, { detail: slug }));
  try { localStorage.setItem(publicationEvent, JSON.stringify({ slug, at: Date.now() })); } catch { /* Realtime also updates other tabs. */ }
}
