import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createHandwritingHandler } from "../supabase/functions/recognize-handwriting/handler.mjs";
const png = `data:image/png;base64,${(await readFile(new URL("./fixtures/studio.png", import.meta.url))).toString("base64")}`;
const request = (body = { image: png }, headers = {}) => new Request("https://studio.test/recognize", { method: "POST", headers: { authorization: "Bearer test-session", "content-type": "application/json", origin: "https://imjwoo.com", ...headers }, body: JSON.stringify(body) });
const settings = { enabled: true, key: "test-key" };
const unexpected = () => { throw new Error("Provider must not be called"); };

test("anonymous and non-owner calls never invoke the paid provider", async () => {
  const handler = createHandwritingHandler({ authorize: async () => null, config: () => settings, fetchImpl: unexpected });
  assert.equal((await handler(request({}, { authorization: "" }))).status, 401);
  assert.equal((await handler(request())).status, 403);
});
test("disabled or unconfigured recognition never sends an image", async () => {
  const handler = createHandwritingHandler({ authorize: async () => "owner", config: () => ({ enabled: false, key: "" }), fetchImpl: unexpected });
  assert.equal((await handler(request())).status, 503);
});
test("wrong origin, malformed payload and non-PNG images are rejected before recognition", async () => {
  const handler = createHandwritingHandler({ authorize: async () => "owner", config: () => settings, fetchImpl: unexpected });
  assert.equal((await handler(request({}, { origin: "https://evil.example" }))).status, 403);
  assert.equal((await handler(request({ image: "https://example.com/private.png" }))).status, 400);
  assert.equal((await handler(request({ image: "data:image/png;base64,c2VjcmV0" }))).status, 400);
  assert.equal((await handler(request({}, { "content-length": "5000000" }))).status, 413);
});
test("only the supplied crop is sent once, response storage and tools are disabled", async () => {
  let calls = 0;
  const handler = createHandwritingHandler({ authorize: async () => "owner", config: () => settings, fetchImpl: async (url, init) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/responses");
    const body = JSON.parse(init.body);
    assert.equal(body.store, false);
    assert.equal(body.input[0].content[0].image_url, png);
    assert.equal(body.max_output_tokens, 2400);
    assert.equal(body.tools, undefined);
    assert.equal(body.text.format.type, "json_schema");
    return Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({ text: " 서버 → Server\r\n요청 Request " }) }] }] });
  } });
  const result = await handler(request());
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { text: "서버 → Server\n요청 Request" });
  assert.equal(calls, 1);
});
test("provider failures do not leak response bodies or trigger paid retries", async () => {
  let calls = 0;
  const handler = createHandwritingHandler({ authorize: async () => "owner", config: () => settings, fetchImpl: async () => { calls++; return new Response("PRIVATE PROVIDER ERROR", { status: 500 }); } });
  const result = await handler(request());
  assert.equal(result.status, 502);
  assert.doesNotMatch(await result.text(), /PRIVATE/);
  assert.equal(calls, 1);
});
test("requests are throttled per authenticated owner", async () => {
  let calls = 0;
  const handler = createHandwritingHandler({ authorize: async () => "owner", config: () => settings, now: () => 1000, fetchImpl: async () => { calls++; return new Response(null, { status: 429 }); } });
  for (let i = 0; i < 8; i++) await handler(request());
  assert.equal((await handler(request())).status, 429);
  assert.equal(calls, 8);
});
