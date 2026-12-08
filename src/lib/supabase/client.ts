"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

/**
 * One browser client for the whole app. Row-level security keeps each reader's data private.
 *
 * Sign-in links use the implicit flow, so a link works in whichever browser or device opens it
 * (the PKCE flow only works in the browser that asked for the link, which breaks when a phone's
 * mail app opens it). The session is kept in this browser until the reader signs out.
 */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { flowType: "implicit", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
    );
  }
  return client;
}
