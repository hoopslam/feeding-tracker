import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { isMissingFromSchema, isRowFailure } from "@/sync/errors";
import { createSupabaseRemote } from "@/sync/supabaseRemote";

/** The real supabase-js client with a scripted server. */
function connect(status: number, body: unknown) {
  const requests: { method: string; path: string; body: unknown }[] = [];
  const client = createClient("https://test.supabase.co", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        requests.push({
          method: init?.method ?? "GET",
          path: decodeURIComponent(url.pathname.replace("/rest/v1", "") + url.search),
          body: init?.body ? JSON.parse(String(init.body)) : null,
        });
        return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
      },
    },
  });
  return { remote: createSupabaseRemote(client), requests };
}

describe("Supabase requests", () => {
  it("updates a row only at the revision it was read at", async () => {
    const { remote, requests } = connect(200, [{ id: "d", revision: 8 }]);
    expect(await remote.updateRow("diaper", "d", 7, { note: "x" })).toMatchObject({ revision: 8 });
    expect(requests).toEqual([
      { method: "PATCH", path: "/diapers?id=eq.d&revision=eq.7&select=*", body: { note: "x" } },
    ]);
  });

  it("returns null when no row was at that revision", async () => {
    const { remote } = connect(200, []);
    expect(await remote.updateRow("diaper", "d", 7, { note: "x" })).toBeNull();
  });

  it("asks for one revision range at a time, oldest first", async () => {
    const { remote, requests } = connect(200, []);
    await remote.listRows("height", "h", { after: 3, upTo: 9, limit: 500 });
    expect(requests[0]!.path).toBe(
      "/heights?select=*&household_id=eq.h&revision=gt.3&revision=lte.9&order=revision.asc&limit=500",
    );
  });

  it("reads the household id from accept_invite", async () => {
    const { remote, requests } = connect(200, "household-id");
    expect(await remote.acceptInvite("ABCD2345", "Dad")).toBe("household-id");
    expect(requests[0]).toMatchObject({ path: "/rpc/accept_invite", body: { invite_code: "ABCD2345", display_name: "Dad" } });
  });

  it("turns the error body that accept_invite returns with a 400 into a thrown message", async () => {
    const { remote } = connect(400, { code: "P0001", message: "invite not found", details: null, hint: null });
    await expect(remote.acceptInvite("WRONGONE", "Dad")).rejects.toMatchObject({ message: "invite not found", status: 400 });
  });

  it("keeps enough of an error to tell a refused row from a missing migration or an outage", async () => {
    const failure = async (status: number, code: string) => {
      const { remote } = connect(status, { code, message: "x" });
      return remote.insertRow("diaper", {}).then(
        () => null,
        (error: unknown) => error,
      );
    };
    expect(isRowFailure(await failure(400, "23514"))).toBe(true);
    expect(isRowFailure(await failure(403, "42501"))).toBe(true);
    expect(isRowFailure(await failure(500, "XX000"))).toBe(false);
    expect(isRowFailure(await failure(401, "PGRST301"))).toBe(false);
    const missing = await failure(400, "42703");
    expect(isMissingFromSchema(missing)).toBe(true);
    expect(isRowFailure(missing)).toBe(false);
  });
});
