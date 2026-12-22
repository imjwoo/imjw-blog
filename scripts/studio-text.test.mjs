import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../lib/studio/text-label.ts", import.meta.url), "utf8");
const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { readTextLabel, studioFonts } = await import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);

test("saved editable Korean text metadata survives JSON roundtrip", () => {
  const value = { version: 1, text: "클라이언트 → 서버\n응답을 돌려준다", fontId: "gaegu", size: 32, color: "#1c1917" };
  const scene = JSON.parse(JSON.stringify({ customData: { studioText: value } }));
  assert.deepEqual(readTextLabel(scene.customData), value);
  assert.equal(readTextLabel({}), null);
});

test("imported text metadata rejects unsupported fonts and unbounded values", () => {
  const value = { version: 1, text: "한글", fontId: "gaegu", size: 32, color: "#1c1917" };
  for (const patch of [{ version: 2 }, { text: " " }, { text: "가".repeat(1001) }, { fontId: "external-font" }, { size: 0 }, { size: Infinity }, { size: NaN }, { color: "url(external)" }]) {
    assert.equal(readTextLabel({ studioText: { ...value, ...patch } }), null);
  }
});

test("all six Korean choices ship compressed font files and OFL licenses", async () => {
  assert.equal(studioFonts.length, 6);
  for (const font of studioFonts) {
    const base = new URL(`../public/fonts/studio/${font.id}/`, import.meta.url);
    const bytes = await readFile(new URL(`${font.file}.woff2`, base));
    assert.equal(bytes.subarray(0, 4).toString(), "wOF2");
    assert.ok(bytes.length < 1024 * 1024, "Each font stays under 1 MB");
    assert.match(await readFile(new URL("OFL.txt", base), "utf8"), /SIL OPEN FONT LICENSE/i);
  }
});


test("title labels retain an opaque white backing through saved metadata", () => {
  const value = { version: 1, text: "Controlplane", fontId: "nanumgothic", size: 20, color: "#1c1917", background: "#ffffff" };
  assert.deepEqual(readTextLabel(JSON.parse(JSON.stringify({studioText:value}))),value);
  assert.equal(readTextLabel({studioText:{...value,background:"url(remote)"}}),null);
});
