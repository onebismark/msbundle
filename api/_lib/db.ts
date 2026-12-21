import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env.js";

let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (!client) {
    client = createClient(env.supabaseUrl(), env.supabaseServiceKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** Used by the local test harness only. */
export function __set(c: unknown): void {
  client = c as SupabaseClient;
}

export async function getSetting<T>(key: string): Promise<T | null> {
  const { data } = await db().from("msb_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? null;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db()
    .from("msb_settings")
    .upsert({ key, value, updated_at: new Date().toISOString() });
}

export async function logWebhook(source: string, event: string | null, reference: string | null, payload: unknown) {
  try {
    await db().from("msb_webhook_events").insert({ source, event, reference, payload });
  } catch {
    /* logging must never break a webhook */
  }
}
