import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export function studioHeaders(key) {
  // Opaque API keys go in apikey; they are not user JWT bearer tokens.
  return key.startsWith("sb_secret_")
    ? { apikey: key }
    : { apikey: key, Authorization: `Bearer ${key}` };
}

export function validPreviewPath(value) {
  return typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.png$/i.test(value);
}

export function resolvePlacements(placements, posts) {
  const accepted = [];
  const orphaned = [];
  for (const placement of placements) {
    if (!validPreviewPath(placement.preview_path) || !/^[0-9a-f-]{36}$/i.test(placement.id)) {
      throw new Error("Invalid studio file path or placement ID");
    }
    const post = posts.find((item) => item.slug === placement.post_slug);
    if (!post || (placement.anchor_id !== "__start" && !post.content?.some((block) => block.sourceId === placement.anchor_id))) {
      orphaned.push(placement);
    } else accepted.push(placement);
  }
  return { accepted, orphaned };
}

async function main() {
  if (!url && !secret) {
    console.log("Skipping studio sync: Supabase is not configured.");
    return;
  }
  if (!url || !secret) throw new Error("Studio sync needs both SUPABASE_URL and SUPABASE_SECRET_KEY. Refusing to deploy an incomplete snapshot.");
  const base = new URL(url);
  if (base.protocol !== "https:") throw new Error("Supabase URL must use HTTPS");
  const headers = studioHeaders(secret);
  const placements = [];
  // PostgREST caps response rows, so fetch all pages explicitly.
  for (let offset = 0; ; offset += 500) {
    const response = await fetch(new URL(`/rest/v1/studio_placements?select=*&order=id&limit=500&offset=${offset}`, base), { headers });
    if (!response.ok) throw new Error(`Studio placement sync failed (${response.status}). Existing deployment will be kept.`);
    const rows = await response.json();
    placements.push(...rows);
    if (rows.length < 500) break;
  }
  const source = await readFile("data/notion-posts.ts", "utf8");
  const json = source.match(/export const notionPosts: BlogPost\[\] = ([\s\S]*?);\s*export const notionCategoryGroups/);
  if (!json) throw new Error("Could not parse generated Notion posts");
  const { accepted, orphaned } = resolvePlacements(placements, JSON.parse(json[1]));
  for (const item of orphaned) console.warn(`::warning::Studio placement ${item.id} has no matching post/paragraph; skipped. Reposition it in /studio.`);
  const root = path.join(process.cwd(), "public/images/studio");
  await rm(root, { recursive: true, force: true });
  await mkdir(root, { recursive: true });
  const published = [];
  for (const placement of accepted) {
    const response = await fetch(new URL(`/storage/v1/object/authenticated/studio/${placement.preview_path}`, base), { headers });
    if (!response.ok) throw new Error(`Studio image download failed (${response.status})`);
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > 20 * 1024 * 1024 || buffer.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") throw new Error("Invalid studio PNG");
    const filename = `${placement.id}.png`;
    await writeFile(path.join(root, filename), buffer);
    published.push({ id: placement.id, postSlug: placement.post_slug, anchorId: placement.anchor_id, src: `/images/studio/${filename}`, caption: placement.caption, previewPath: placement.preview_path });
  }
  await writeFile("data/studio-placements.ts", `import type { PublishedDrawing } from "@/lib/studio/types";\n\nexport const studioPlacements: PublishedDrawing[] = ${JSON.stringify(published, null, 2)};\n`);
  console.log(`Synced ${published.length} published studio drawing(s).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
