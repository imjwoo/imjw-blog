// Retired: all handwriting recognition runs on the device. No provider request is possible.
Deno.serve(() => new Response(JSON.stringify({ error: "기기 내 무료 인식으로 전환되었습니다. 작업실을 새로고침해주세요." }), {
  status: 410,
  headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "https://imjwoo.com", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" },
}));
