import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const code = ts.transpileModule(await readFile(new URL("../lib/studio/publication-state.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { visiblePublications, matchingBackup } = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const backup = [{ id: "drawing", previewPath: "version-1.png", src: "/static.png" }];

test("static backups survive an unavailable live service", () => {
  assert.deepEqual(visiblePublications(null, backup), backup);
});
test("an unpublished image never returns from its static backup after a successful response", () => {
  assert.deepEqual(visiblePublications([], backup), []);
});
test("a live revision replaces rather than duplicates its static backup", () => {
  const live = [{ ...backup[0], previewPath: "version-2.png", src: "https://example.test/latest.png" }];
  assert.deepEqual(visiblePublications(live, backup), live);
  assert.equal(matchingBackup(live[0], backup), undefined);
});
test("an image error can fall back only to the same published revision", () => {
  assert.equal(matchingBackup({ ...backup[0], src: "https://example.test/live.png" }, backup), backup[0]);
});
