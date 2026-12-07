import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";

// Dipakai hanya di komponen klien (Realtime).
export function createClient() {
  const { url, anonKey } = supabaseEnv();
  return createBrowserClient(url, anonKey);
}
