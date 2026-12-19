import test from "node:test";
import assert from "node:assert/strict";
import { convertBlocksToContent } from "./sync-notion-blog.mjs";

const rich = (text, code = false) => [{ plain_text: text, annotations: { code } }];
test("paragraph IDs and inline code survive conversion", async () => {
  const { content } = await convertBlocksToContent([
    { id: "p1", type: "paragraph", paragraph: { rich_text: [...rich("요청은 "), ...rich("nginx", true), ...rich("를 통과한다.")] } },
    { id: "p2", type: "paragraph", paragraph: { rich_text: rich("키워드: 테스트") } },
  ], "test");
  assert.equal(content.length, 1);
  assert.equal(content[0].sourceId, "p1");
  assert.equal(content[0].spans[1].code, true);
});
test("list grouping, code, and headings keep their original content", async () => {
  const { content, toc } = await convertBlocksToContent([
    { id: "a", type: "bulleted_list_item", bulleted_list_item: { rich_text: rich("A") } },
    { id: "b", type: "bulleted_list_item", bulleted_list_item: { rich_text: rich("B") } },
    { id: "c", type: "code", code: { rich_text: rich("const x = 1;"), language: "javascript" } },
    { id: "d", type: "heading_2", heading_2: { rich_text: rich("요청 흐름") } },
  ], "test");
  assert.deepEqual(content[0], { type: "bulletedList", sourceId: "a", items: ["A", "B"] });
  assert.equal(content[1].code, "const x = 1;");
  assert.equal(content[1].sourceId, "c");
  assert.equal(content[2].sourceId, "d");
  assert.deepEqual(toc, ["요청 흐름"]);
});
test("table child rows remain intact", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ results: [
    { type: "table_row", table_row: { cells: [rich("항목"), rich("내용")] } },
    { type: "table_row", table_row: { cells: [rich("요청"), rich("응답")] } },
  ], has_more: false });
  try {
    const { content } = await convertBlocksToContent([{ id: "table", type: "table", table: { has_column_header: true } }], "test");
    assert.equal(content[0].sourceId, "table");
    assert.deepEqual(content[0].headers, ["항목", "내용"]);
    assert.deepEqual(content[0].rows, [["요청", "응답"]]);
  } finally { globalThis.fetch = original; }
});
