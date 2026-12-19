import test from "node:test";
import assert from "node:assert/strict";
import { resolvePlacements, studioHeaders, validPreviewPath } from "./sync-studio.mjs";

test("opaque server API keys are not sent as user bearer tokens", () => {
  assert.deepEqual(studioHeaders("sb_secret_test"), { apikey: "sb_secret_test" });
  assert.deepEqual(studioHeaders("legacy-test"), { apikey: "legacy-test", Authorization: "Bearer legacy-test" });
});

const id = "8eb7e5b1-e18c-48f8-a58e-0c38c215fab1";
const placement = { id, post_slug: "network", anchor_id: "notion-paragraph", preview_path: `${id}/${id}.png` };

test("paragraph IDs keep a drawing attached after paragraphs move", () => {
  const post = { slug: "network", content: [{ sourceId: "new-paragraph" }, { sourceId: "notion-paragraph" }] };
  assert.equal(resolvePlacements([placement], [post]).accepted.length, 1);
});
test("removed paragraphs and unpublished posts do not move drawings elsewhere", () => {
  assert.equal(resolvePlacements([placement], [{ slug: "network", content: [] }]).orphaned.length, 1);
  assert.equal(resolvePlacements([placement], []).orphaned.length, 1);
});
test("start placement works even without paragraphs", () => {
  assert.equal(resolvePlacements([{ ...placement, anchor_id: "__start" }], [{ slug: "network" }]).accepted.length, 1);
});
test("only immutable PNG revision paths can be downloaded", () => {
  assert.equal(validPreviewPath(placement.preview_path), true);
  for (const value of ["../../secret", `${id}/../file.png`, "https://evil.test/file.png", `${id}/${id}.json`]) assert.equal(validPreviewPath(value), false);
  assert.throws(() => resolvePlacements([{ ...placement, preview_path: "../secret" }], []));
});
