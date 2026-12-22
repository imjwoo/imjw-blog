import { createHandwritingHandler } from "./handler.mjs";

const handler = createHandwritingHandler({
  config: () => ({ enabled: Deno.env.get("HANDWRITING_ENABLED") === "true", key: Deno.env.get("OPENAI_API_KEY"), model: Deno.env.get("HANDWRITING_MODEL") }),
  authorize: async (authorization) => {
    const url = Deno.env.get("SUPABASE_URL");
    const key = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default || Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !key) return null;
    const headers = { apikey: key, Authorization: authorization };
    const account = await fetch(`${url}/auth/v1/user`, { headers, signal: AbortSignal.timeout(10000) });
    if (!account.ok) return null;
    const user = await account.json();
    if (typeof user.id !== "string" || !/^[0-9a-f-]{36}$/i.test(user.id)) return null;
    // Use the caller's session and existing membership RLS, never service_role.
    const membership = await fetch(`${url}/rest/v1/studio_admins?select=user_id&user_id=eq.${encodeURIComponent(user.id)}`, { headers, signal: AbortSignal.timeout(10000) });
    if (!membership.ok) return null;
    const rows = await membership.json();
    return rows.some((row) => row.user_id === user.id) ? user.id : null;
  },
});
Deno.serve(handler);
