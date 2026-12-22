import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
const source = await readFile(new URL("../lib/studio/handwriting.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { selectedHandwriting, unchangedHandwriting, recognitionText } = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const stroke = { id: "stroke", type: "freedraw", points: [[0, 0], [10, 20]], isDeleted: false, version: 2 };

test("only selected handwriting reaches the recognition crop, never other figures", () => {
  const other = { id: "other", type: "rectangle", isDeleted: false, version: 1 };
  const elements = [stroke, { ...stroke, id: "unselected" }, other];
  assert.deepEqual(selectedHandwriting(elements, { stroke: true }), [stroke]);
  assert.equal(selectedHandwriting(elements, { stroke: true, other: true }), null);
  assert.equal(selectedHandwriting(elements, {}), null);
  assert.equal(selectedHandwriting([{ ...stroke, isDeleted: true }], { stroke: true }), null);
});
test("recognition rejects excessive stroke selections", () => {
  const elements = Array.from({ length: 401 }, (_, index) => ({ ...stroke, id: String(index) }));
  assert.equal(selectedHandwriting(elements, Object.fromEntries(elements.map((e) => [e.id, true]))), null);
  assert.equal(selectedHandwriting([{ ...stroke, points: Array(40001).fill([0, 0]) }], { stroke: true }), null);
});
test("apply refuses stale, deleted or missing source strokes without touching the scene", () => {
  assert.equal(unchangedHandwriting([stroke], [stroke]), true);
  assert.equal(unchangedHandwriting([{ ...stroke, version: 3 }], [stroke]), false);
  assert.equal(unchangedHandwriting([{ ...stroke, isDeleted: true }], [stroke]), false);
  assert.equal(unchangedHandwriting([], [stroke]), false);
  assert.equal(unchangedHandwriting([stroke], []), false);
});
test("recognition preserves bilingual text and line breaks, rejecting empty or excessive output", () => {
  assert.equal(recognitionText("  서버 → Server\r\n요청 Request  "), "서버 → Server\n요청 Request");
  for (const value of [null, {}, " ", "가".repeat(1001)]) assert.throws(() => recognitionText(value));
});
