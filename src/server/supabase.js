import { createClient } from "@supabase/supabase-js";

let adminClient = null;

export function hasSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SECRET_KEY || "").trim();
  return /^https?:\/\//i.test(url) && key.length > 0;
}

export function getSupabaseAdmin() {
  if (adminClient) return adminClient;
  const url = (process.env.SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!/^https?:\/\//i.test(url) || !key) {
    throw new Error(
      "Set valid SUPABASE_URL (https://...) and SUPABASE_SECRET_KEY in .env.local.",
    );
  }
  adminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminClient;
}

