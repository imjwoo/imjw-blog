import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

test("local placement preview is isolated from production and survives reload", async () => {
  const originalEnv = { mode: process.env.NODE_ENV, preview: process.env.NEXT_PUBLIC_STUDIO_LOCAL_PREVIEW };
  const descriptors = Object.fromEntries(["window", "localStorage"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const storage = new Map();
  Object.defineProperty(globalThis, "window", { configurable: true, value: new EventTarget() });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) } });
  const source = ts.transpileModule(await readFile(new URL("../lib/studio/local-preview.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const load = () => import(`data:text/javascript;base64,${Buffer.from(`${source}\n//${crypto.randomUUID()}`).toString("base64")}`);
  try {
    process.env.NODE_ENV = "development";
    process.env.NEXT_PUBLIC_STUDIO_LOCAL_PREVIEW = "1";
    const local = await load();
    const placement = { id: "test", post_slug: "local-drawing-playground", anchor_id: "local-paragraph-1", drawing_id: "drawing", preview_path: "drawing/version.png", caption: "연습 그림" };
    let changes = 0;
    window.addEventListener(local.localPlacementEvent, () => changes++);
    local.writeLocalPlacements([placement]);
    assert.equal(changes, 1);
    assert.deepEqual((await load()).readLocalPlacements(), [placement]);
    assert.ok(local.localStudioPost.content.some((block) => block.sourceId === placement.anchor_id));

    process.env.NODE_ENV = "production";
    const production = await load();
    assert.equal(production.localStudioPreview, false);
    assert.deepEqual(production.readLocalPlacements(), []);
    assert.throws(() => production.writeLocalPlacements([]), /로컬 미리보기/);
    assert.equal(storage.size, 1);
  } finally {
    for (const [key, value] of [["NODE_ENV", originalEnv.mode], ["NEXT_PUBLIC_STUDIO_LOCAL_PREVIEW", originalEnv.preview]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    for (const name of ["window", "localStorage"]) {
      if (descriptors[name]) Object.defineProperty(globalThis, name, descriptors[name]); else delete globalThis[name];
    }
  }
});
