import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

export function getStudioClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return client;
}

// Supabase Auth uses email identifiers internally; the owner can enter just their ID.
export function studioEmail(identifier: string) {
  const id = identifier.trim().toLowerCase();
  return id.includes("@") ? id : `${id}@studio.imjwoo.com`;
}
