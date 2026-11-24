import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { supabasePublishableKey, supabaseUrl } from "@/sync/config";
import { authStorage } from "@/sync/storage";

let client: SupabaseClient | null = null;

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function isTokenRefresh(input: RequestInfo | URL, init?: RequestInit): boolean {
  const url = requestUrl(input);
  if (!url.includes("/auth/v1/token")) return false;
  const body = typeof init?.body === "string" ? init.body : "";
  return body.includes("refresh_token") || url.includes("grant_type=refresh_token");
}

/** Retry a refresh that fails with a gateway or network error, and never hand supabase-js a 5xx it treats as a sign-out. */
async function authAwareFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (!isTokenRefresh(input, init)) return fetch(input, init);
  let lastStatus = 0;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(input, init);
      if (response.status < 500 && response.status !== 408 && response.status !== 429) return response;
      lastStatus = response.status;
    } catch {
      lastStatus = 0;
    }
    if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
  }
  return new Response(
    JSON.stringify({
      error: "server_error",
      error_description: "token refresh unavailable",
      msg: `token refresh unavailable (${lastStatus || "network"})`,
    }),
    { status: 503, headers: { "content-type": "application/json" } },
  );
}

export function getSupabase(): SupabaseClient {
  client ??= createClient(supabaseUrl, supabasePublishableKey, {
    global: { fetch: authAwareFetch },
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });
  return client;
}
