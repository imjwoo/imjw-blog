// Runs only on explicit verification builds. Creates and removes its own accounts/data.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import ts from "typescript";
import { PDFDocument } from "pdf-lib";
import { createClient } from "@supabase/supabase-js";

const root = process.cwd();
const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
assert.ok(url && secret && publishable, "Live verification needs server and publishable configuration");
assert.equal(process.env.STUDIO_LIVE_VERIFY, "1", "Explicit STUDIO_LIVE_VERIFY=1 is required");
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, secret, options);
const accounts = [];
const drawingId = crypto.randomUUID();
const placementId = crypto.randomUUID();
const files = [];
let pdfNoteId;
let pdfOwnerId;
const runId = crypto.randomUUID();
const slug = `studio-verification-${runId}`;
const runtime = await mkdtemp(path.join(root, ".studio-live-runtime-"));
const preview = path.join(root, "outputs/studio-live");
let userClient;
const realtimeChannels = [];

async function waitFor(check, message) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.fail(message);
}

function checked(result, operation) {
  if (result.error) throw new Error(`${operation}: ${result.error.message}`);
  return result.data;
}

async function createTestAccount(label) {
  const email = `studio-${label}-${runId}@example.invalid`;
  const password = `${crypto.randomUUID()}!Aa1`;
  const data = checked(await admin.auth.admin.createUser({ email, password, email_confirm: true }), "Create verification account");
  accounts.push(data.user.id);
  return { id: data.user.id, email, password };
}

async function verify() {
  // Run the production saveDrawing implementation, transpiling only its TS syntax.
  for (const name of ["client", "storage", "pdf-notes", "pdf-storage"]) {
    const source = await readFile(path.join(root, `lib/studio/${name}.ts`), "utf8");
    const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    await writeFile(path.join(runtime, `${name}.mjs`), output.replace(/from (['"])(\.\/[^'"]+)\1/g, (_match, quote, name) => `from ${quote}${name}.mjs${quote}`));
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = publishable;
  const { getStudioClient } = await import(pathToFileURL(path.join(runtime, "client.mjs")));
  const { saveDrawing, deleteDrawing } = await import(pathToFileURL(path.join(runtime, "storage.mjs")));
  userClient = getStudioClient();
  const owner = await createTestAccount("owner");
  checked(await admin.from("studio_admins").insert({ user_id: owner.id }), "Authorize test owner");
  checked(await userClient.auth.signInWithPassword({ email: owner.email, password: owner.password }), "Owner login");
  owner.password = "";

  const { savePdfNote, loadPdfNote } = await import(pathToFileURL(path.join(runtime, "pdf-storage.mjs")));
  const pdf = await PDFDocument.create(); pdf.addPage([600,800]); pdf.addPage([400,600]);
  const pdfSource = await pdf.save();
  const pdfInk = { version:1,pages:{1:[{id:"verification-stroke",color:"#e54824",width:2,opacity:1,points:[[0.1,0.2],[0.8,0.3]]}]}};
  const pdfFirst = await savePdfNote(null, `Verification PDF ${runId}`, pdfSource, 2, pdfInk);
  pdfNoteId = pdfFirst.id; pdfOwnerId = owner.id;
  const reopened = await loadPdfNote(pdfFirst);
  assert.ok(Buffer.from(reopened.source).equals(Buffer.from(pdfSource)));
  assert.deepEqual(reopened.ink,pdfInk);
  const pdfSecond = await savePdfNote(pdfFirst, `Edited PDF ${runId}`, pdfSource, 2, {version:1,pages:{2:pdfInk.pages[1]}});
  assert.equal(pdfSecond.revision,2);
  await assert.rejects(()=>savePdfNote(pdfFirst,"Stale PDF",pdfSource,2,pdfInk),/다른 기기/);
  const anonymousPdf = createClient(url,publishable,options);
  const anonRows = await anonymousPdf.from("studio_pdf_notes").select("id").eq("id",pdfNoteId);
  assert.ok(anonRows.error || !anonRows.data?.length);
  assert.ok((await anonymousPdf.storage.from("studio-pdf-notes").createSignedUrl(pdfSecond.source_path,60)).error);
  const publicResponse = await fetch(`${url}/storage/v1/object/public/studio-pdf-notes/${pdfSecond.source_path}`);
  assert.notEqual(publicResponse.status,200);
  const pdfOutsider = await createTestAccount("pdf-outsider");
  const outsiderPdfClient = createClient(url,publishable,options);
  checked(await outsiderPdfClient.auth.signInWithPassword({email:pdfOutsider.email,password:pdfOutsider.password}),"PDF outsider login");
  const outsiderRows = checked(await outsiderPdfClient.from("studio_pdf_notes").select("id").eq("id",pdfNoteId),"PDF outsider query");
  assert.deepEqual(outsiderRows,[]);
  assert.ok((await outsiderPdfClient.storage.from("studio-pdf-notes").download(pdfSecond.annotation_path)).error);
  const outsiderUpdate=await outsiderPdfClient.from("studio_pdf_notes").update({title:"forbidden"}).eq("id",pdfNoteId).select();
  assert.ok(outsiderUpdate.error || !outsiderUpdate.data?.length);
  await outsiderPdfClient.auth.signOut();
  console.log("PASS private PDF save, original reload, ink edit, stale revision rejection, anonymous/public/outsider access denied");

  const scene = await readFile(path.join(root, "scripts/fixtures/studio.excalidraw"));
  const png = await readFile(path.join(root, "scripts/fixtures/studio.png"));
  const first = await saveDrawing(null, `검증용 흐름 ${runId}`, new Blob([scene], { type: "application/json" }), new Blob([png], { type: "image/png" }));
  // Track the generated ID rather than touching any pre-existing user drawing.
  assert.equal(first.revision, 1);
  files.push(first.scene_path, first.preview_path);
  await writeFile(path.join(runtime, "drawing-id"), first.id);
  const downloadedScene = checked(await userClient.storage.from("studio").download(first.scene_path), "Download saved source");
  assert.ok(Buffer.from(await downloadedScene.arrayBuffer()).equals(scene));
  const signed = checked(await userClient.storage.from("studio").createSignedUrl(first.preview_path, 60), "Create preview URL");
  const pngResponse = await fetch(signed.signedUrl);
  assert.equal(pngResponse.status, 200);
  assert.ok(Buffer.from(await pngResponse.arrayBuffer()).equals(png));
  console.log("PASS actual owner login, production saveDrawing, source reload and PNG preview");

  const visitor = createClient(url, publishable, options);
  assert.ok((await visitor.storage.from("studio").createSignedUrl(first.preview_path, 60)).error, "Unpublished PNG must stay private");
  const events = [];
  let connected = false;
  let replicationReady = false;
  const channel = visitor.channel(`studio-live-verification-${runId}`)
    .on("system", {}, (payload) => {
      if (payload.extension === "postgres_changes" && payload.status === "ok") replicationReady = true;
      console.log(`Realtime extension readiness: ${payload.extension} ${payload.status}`);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "studio_publications" }, (payload) => {
      if (payload.new?.id === placementId || payload.old?.id === placementId) events.push(payload.eventType);
    }).subscribe((status) => { if (status === "SUBSCRIBED") connected = true; });
  realtimeChannels.push({ client: visitor, channel });
  await waitFor(() => connected && replicationReady, "Anonymous Postgres Changes listener must be ready before publishing");

  const placement = {
    id: placementId, post_slug: slug, anchor_id: "verification-paragraph-1",
    drawing_id: first.id, preview_path: first.preview_path, caption: "문단 사이에 배치한 검증용 그림",
  };
  checked(await userClient.from("studio_placements").upsert(placement, { onConflict: "post_slug,anchor_id,drawing_id" }), "Place drawing");
  await waitFor(() => events.includes("INSERT"), "Publish must notify anonymous readers without deployment");
  const publicRow = checked(await visitor.from("studio_publications").select("*").eq("id", placementId).single(), "Public snapshot read");
  assert.equal(publicRow.preview_path, first.preview_path);
  assert.equal("scene_path" in publicRow, false);
  assert.ok((await visitor.storage.from("studio").download(first.scene_path)).error, "Published source JSON must stay private");
  const publicImage = checked(await visitor.storage.from("studio").createSignedUrl(first.preview_path, 60), "Visitor published PNG access");
  assert.equal((await fetch(publicImage.signedUrl)).status, 200);
  assert.ok((await visitor.from("studio_placements").insert(placement)).error, "Anonymous publish must fail");
  assert.ok((await visitor.from("studio_publications").update({ caption: "denied" }).eq("id", placementId)).error, "Anonymous publication writes must fail");
  console.log("PASS immediate anonymous publication and Realtime event; source, draft and write access stay private");
  const restored = JSON.parse(scene.toString());
  restored.elements[0].x += 30;
  restored.elements[0].version += 1;
  const second = await saveDrawing(first, `수정한 검증용 흐름 ${runId}`, new Blob([JSON.stringify(restored)], { type: "application/json" }), new Blob([png], { type: "image/png" }));
  files.push(second.scene_path, second.preview_path);
  assert.equal(second.revision, 2);
  const readBack = checked(await userClient.from("studio_drawings").select("*").eq("id", first.id).single(), "Read edited drawing");
  assert.equal(readBack.scene_path, second.scene_path);
  const secondScene = checked(await userClient.storage.from("studio").download(second.scene_path), "Reload edited source");
  assert.equal(JSON.parse(await secondScene.text()).elements[0].x, restored.elements[0].x);
  const savedPlacement = checked(await userClient.from("studio_placements").select("*").eq("id", placementId).single(), "Read placement");
  assert.equal(savedPlacement.preview_path, first.preview_path, "Editing must not change the published revision");
  const unchangedPublication = checked(await visitor.from("studio_publications").select("preview_path").eq("id", placementId).single(), "Frozen public revision");
  assert.equal(unchangedPublication.preview_path, first.preview_path);
  assert.ok((await visitor.storage.from("studio").createSignedUrl(second.preview_path, 60)).error, "Saving a new draft must not publish it");
  await assert.rejects(() => saveDrawing(first, "Stale version", new Blob([scene], { type: "application/json" }), new Blob([png], { type: "image/png" })), /다른 기기/);
  console.log("PASS re-edit revision, stable published version, paragraph placement and concurrent-save conflict");

  const outsiderAccount = await createTestAccount("outsider");
  const outsider = createClient(url, publishable, options);
  checked(await outsider.auth.signInWithPassword({ email: outsiderAccount.email, password: outsiderAccount.password }), "Non-owner login");
  outsiderAccount.password = "";
  const deniedRead = checked(await outsider.from("studio_drawings").select("id").eq("id", first.id), "Non-owner filtered read");
  assert.deepEqual(deniedRead, []);
  files.push(`${drawingId}/denied.json`);
  const deniedUpload = await outsider.storage.from("studio").upload(`${drawingId}/denied.json`, new Blob([scene], { type: "application/json" }));
  assert.ok(deniedUpload.error, "Non-owner upload must fail");
  const deniedDownload = await outsider.storage.from("studio").download(first.scene_path);
  assert.ok(deniedDownload.error, "Non-owner source read must fail");
  checked(await outsider.from("studio_drawings").delete().eq("id", first.id), "Non-owner delete is filtered");
  assert.ok(checked(await userClient.from("studio_drawings").select("id").eq("id", first.id).single(), "Owner drawing survives outsider delete"));
  checked(await outsider.from("studio_publications").update({ caption: "denied" }).eq("id", placementId), "Non-owner publication update is filtered");
  assert.equal(checked(await visitor.from("studio_publications").select("caption").eq("id", placementId).single(), "Read unchanged caption").caption, placement.caption);
  await outsider.auth.signOut();
  console.log("PASS real non-owner account cannot read private originals or write studio data");

  checked(await userClient.from("studio_placements").upsert({ ...placement, preview_path: second.preview_path }, { onConflict: "post_slug,anchor_id,drawing_id" }), "Publish revised drawing");
  await waitFor(() => events.includes("UPDATE"), "Republish must notify existing readers");
  assert.equal(checked(await visitor.from("studio_publications").select("preview_path").eq("id", placementId).single(), "Read republished revision").preview_path, second.preview_path);

  const posts = [{
    slug, title: "그림 문단 배치 검증", excerpt: "운영에 게시하지 않는 검증 전용 글", date: "2026-12-19", category: "검증", tags: [], toc: [],
    content: [
      { type: "paragraph", sourceId: "verification-paragraph-1", text: "그림 앞 문단: 클라이언트의 요청이 서버에 도착한다." },
      { type: "paragraph", sourceId: "verification-paragraph-2", text: "그림 뒤 문단: 서버의 응답이 클라이언트로 돌아간다." },
    ],
  }];
  await mkdir(path.join(preview, "data"), { recursive: true });
  await writeFile(path.join(preview, "data/notion-posts.ts"), `import type { BlogCategoryGroup, BlogPost } from "./site";\nexport const notionPosts: BlogPost[] = ${JSON.stringify(posts)};\nexport const notionCategoryGroups: BlogCategoryGroup[] = [];\n`);
  const sync = await promisify(execFile)(process.execPath, [path.join(root, "scripts/sync-studio.mjs")], { cwd: preview, env: process.env });
  assert.match(sync.stdout, /Synced 1 published studio drawing/);
  const source = await readFile(path.join(preview, "data/studio-placements.ts"), "utf8");
  const published = JSON.parse(source.slice(source.indexOf(" = ") + 3).trim().replace(/;$/, ""));
  assert.equal(published[0].anchorId, "verification-paragraph-1");
  assert.equal(published[0].postSlug, slug);
  assert.ok((await readFile(path.join(preview, "public", published[0].src))).equals(png));
  await writeFile(path.join(preview, "verification.json"), JSON.stringify({ slug, placementId, checks: ["owner-login", "save", "reload", "edit", "conflict", "place", "private-access", "static-png-download"] }, null, 2));
  console.log("PASS production publisher downloads the selected immutable PNG into the paragraph snapshot");
  checked(await userClient.from("studio_placements").delete().eq("id", placementId), "Unpublish immediately");
  await waitFor(() => events.includes("DELETE"), "Unpublish must notify existing readers");
  assert.deepEqual(checked(await visitor.from("studio_publications").select("*").eq("id", placementId), "Read unpublished result"), []);
  assert.ok((await visitor.storage.from("studio").createSignedUrl(second.preview_path, 60)).error, "Unpublished PNG no longer allows new visitor URLs");
  assert.ok((await readFile(path.join(preview, "public", published[0].src))).equals(png), "Static backup must still exist");
  console.log("PASS immediate unpublish and Realtime DELETE, while the static image backup remains intact");

  await assert.rejects(() => deleteDrawing(first), /다른 기기/, "Stale devices must not delete newer edits");
  checked(await userClient.from("studio_placements").insert(placement), "Republish test drawing before deletion");
  assert.ok(checked(await visitor.from("studio_publications").select("id").eq("id", placementId).single(), "Publication exists before drawing deletion"));
  const deleted = await deleteDrawing(second);
  assert.equal(deleted.filesRemoved, true);
  assert.deepEqual(checked(await userClient.from("studio_drawings").select("id").eq("id", first.id), "Deleted gallery drawing"), []);
  assert.deepEqual(checked(await userClient.from("studio_placements").select("id").eq("id", placementId), "Cascaded private placement"), []);
  assert.deepEqual(checked(await visitor.from("studio_publications").select("id").eq("id", placementId), "Cascaded public snapshot"), []);
  assert.deepEqual(checked(await userClient.storage.from("studio").list(first.id), "Removed drawing revisions"), []);
  // A previously downloaded immutable URL can remain in the CDN cache. A new
  // signature request checks current Storage metadata rather than that cache.
  assert.ok((await userClient.storage.from("studio").createSignedUrl(second.scene_path, 60)).error);
  console.log("PASS owner-only drawing deletion, stale revision protection, atomic unpublish and all source/PNG revision cleanup");
}

async function cleanup() {
  const failures = [];
  for (const entry of realtimeChannels) await entry.client.removeChannel(entry.channel);
  // Also remove uncommitted uploads left by the intentional conflict test.
  const idFile = await readFile(path.join(runtime, "drawing-id"), "utf8").catch(() => null);
  if (idFile) {
    const listing = await admin.storage.from("studio").list(idFile, { limit: 100 });
    if (listing.error) failures.push("list test files");
    else files.push(...listing.data.map((item) => `${idFile}/${item.name}`));
  }
  if (pdfNoteId && pdfOwnerId) {
    const prefix = `${pdfOwnerId}/${pdfNoteId}`;
    const listing = await admin.storage.from("studio-pdf-notes").list(prefix,{limit:1000});
    if(listing.error) failures.push("list PDF verification files");
    else {
      const removal = await admin.storage.from("studio-pdf-notes").remove(listing.data.map(item=>`${prefix}/${item.name}`));
      if(removal.error) failures.push(removal.error.message);
    }
    const deletion = await admin.from("studio_pdf_notes").delete().eq("id",pdfNoteId);
    if(deletion.error)failures.push(deletion.error.message);
  }
  for (const result of [
    await admin.from("studio_placements").delete().eq("id", placementId),
    ...(idFile ? [await admin.from("studio_drawings").delete().eq("id", idFile)] : []),
    ...(files.length ? [await admin.storage.from("studio").remove([...new Set(files)])] : []),
  ]) if (result.error) failures.push(result.error.message);
  for (const id of accounts) {
    const result = await admin.auth.admin.deleteUser(id);
    if (result.error) failures.push(result.error.message);
  }
  await userClient?.auth.signOut();
  await rm(runtime, { recursive: true, force: true });
  assert.deepEqual(failures, [], "Verification data cleanup must complete");
  console.log("PASS temporary accounts, memberships, drawings, placements and uploads removed");
}

try { await verify(); } finally { await cleanup(); }
