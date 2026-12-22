import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
const source = await readFile(new URL("../lib/studio/canvas-controls.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { defaultPenWidth, maxPenWidth, penWidthToStroke, strokeToPenWidth, touchViewport, canvasPointerAction, hasPropertyControls, storedLineWidth, titleOutline } = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);

test("empty selection and navigation tools show a settings chooser instead of a blank panel", () => {
  for (const tool of ["selection", "hand", "eraser", "laser"]) assert.equal(hasPropertyControls(tool, 0), false);
  for (const tool of ["freedraw", "rectangle", "text", "image"]) assert.equal(hasPropertyControls(tool, 0), true);
  assert.equal(hasPropertyControls("selection", 1), true);
  assert.equal(hasPropertyControls("selection", 0, true), true);
});

test("pen scale defaults to 2, caps at 5 and renders fine fractional strokes", () => {
  assert.equal(defaultPenWidth, 2);
  assert.equal(maxPenWidth, 5);
  assert.equal(penWidthToStroke(2), 0.4);
  assert.equal(penWidthToStroke(3), 0.6);
  assert.equal(penWidthToStroke(5), 1);
  for (const value of [0.1, 0.5, 1, 2, 3.7, 5]) assert.equal(strokeToPenWidth(penWidthToStroke(value)), value);
});
test("finger pans reveal more canvas at the current zoom without changing scale", () => {
  assert.deepEqual(touchViewport([{ x: 100, y: 200 }], [{ x: 130, y: 100 }], { scrollX: 10, scrollY: 20, zoom: 2 }), { scrollX: 25, scrollY: -30, zoom: 2 });
});
test("two fingers zoom about their centroid without jumping the scene point", () => {
  assert.deepEqual(touchViewport([{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 50, y: 100 }, { x: 250, y: 100 }], { scrollX: 0, scrollY: 0, zoom: 1 }), { scrollX: -75, scrollY: -50, zoom: 2 });
});
test("pen and mouse remain native, palm contact is ignored until released", () => {
  assert.equal(canvasPointerAction("pen", 0, false), "native");
  assert.equal(canvasPointerAction("mouse", 0, false), "native");
  assert.equal(canvasPointerAction("touch", 0, false), "pan");
  assert.equal(canvasPointerAction("touch", 1, false), "ignore");
  assert.equal(canvasPointerAction("touch", 0, true), "ignore");
  assert.equal(canvasPointerAction("touch", 0, false, "selection"), "native");
  assert.equal(canvasPointerAction("touch", 1, false, "selection"), "ignore");
  assert.equal(canvasPointerAction("touch", 0, true, "selection"), "ignore");
});


test("saved line defaults reject corrupt storage and keep fine widths", () => {
  for (const value of [null, "", " ", "NaN", "Infinity", "0", "-1", "5.1", "no"]) assert.equal(storedLineWidth(value), 2);
  for (const value of ["0.1", "0.5", "2", "5"]) assert.equal(storedLineWidth(value), Number(value));
  assert.equal(storedLineWidth("1.26"), 1.3);
});

test("pen title outline is one open path with a blank top gap and complete sides", () => {
  const points = titleOutline(360, 280);
  assert.deepEqual(points[0], [0, 0]);
  assert.deepEqual(points.at(-1), [160, 0]);
  assert.deepEqual(points.slice(1,-1), [[-24,0],[-24,280],[336,280],[336,0]]);
  assert.equal(Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])),360);
});
