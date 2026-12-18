import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Browser-side client. Session persists in localStorage, so guests stay signed in. */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: true, autoRefreshToken: true } },
    );
  }
  return client;
}

export async function ensureAnonymousSession() {
  const sb = supabase();
  const { data } = await sb.auth.getSession();
  if (data.session) return data.session.user;
  const { data: res, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  return res.user!;
}
