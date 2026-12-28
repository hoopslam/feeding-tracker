import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createFamily, join } from "../support/household";
import { startServer, value, type TestServer } from "../support/server";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

type Invite = { code: string; expires_at: string };
const create = (user: string, household: string) =>
  server.as(user, (tx) => value<Invite>(tx, "select public.create_invite($1::uuid)", [household]));
const accept = (user: string, code: string) =>
  server.as(user, (tx) => value<unknown>(tx, "select public.accept_invite($1, 'Guest')", [code]));

describe("invites", () => {
  it("invites to the household it is given, not the caller's oldest one", async () => {
    const first = await createFamily(server);
    const second = await createFamily(server);
    await join(server, second.household, second.owner, first.owner);
    const { code } = await create(first.owner, second.household);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    const guest = await server.createUser();
    expect(await accept(guest, code)).toBe(second.household);
  });

  it("refuses to invite to a household the caller is not in", async () => {
    const { household } = await createFamily(server);
    await expect(create(await server.createUser(), household)).rejects.toThrow(/not a member/);
  });

  it("still makes six-character codes for old app builds, which cannot type eight", async () => {
    const { owner, household } = await createFamily(server);
    const { code } = await server.as(owner, (tx) => value<Invite>(tx, "select public.create_invite()"));
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(await accept(await server.createUser(), code.toLowerCase())).toBe(household);
  });

  it("works once, and again only for the person who used it", async () => {
    const { owner, household } = await createFamily(server);
    const { code } = await create(owner, household);
    const guest = await server.createUser();
    expect(await accept(guest, code)).toBe(household);
    expect(await accept(guest, code)).toBe(household);
    expect(await accept(await server.createUser(), code)).toMatchObject({ message: "invite already used" });
  });

  it("refuses an expired code", async () => {
    const { owner, household } = await createFamily(server);
    const { code } = await create(owner, household);
    await server.query("update public.invites set expires_at = now() - interval '1 minute' where code = $1", [code]);
    expect(await accept(await server.createUser(), code)).toMatchObject({ message: "invite expired" });
  });

  it("answers a wrong code with an HTTP 400 and records the attempt", async () => {
    const guest = await server.createUser();
    const status = await server.as(guest, async (tx) => {
      await tx.query("select public.accept_invite('WRONGONE', 'Guest')");
      return value<string>(tx, "select current_setting('response.status')");
    });
    expect(status).toBe("400");
    const attempts = await server.query("select 1 from public.invite_attempts where user_id = $1", [guest]);
    expect(attempts).toHaveLength(1);
  });

  it("stops guessing after ten wrong codes, even for a right one, until the window passes", async () => {
    const { owner, household } = await createFamily(server);
    const { code } = await create(owner, household);
    const guest = await server.createUser();
    for (let guess = 0; guess < 10; guess += 1) await accept(guest, "WRONGONE");
    await expect(accept(guest, code)).rejects.toThrow(/too many invite attempts/);
    await server.query("update public.invite_attempts set failed_at = failed_at - interval '16 minutes'");
    expect(await accept(guest, code)).toBe(household);
  });

  it("shows a code to its maker and the owner, not to other caregivers", async () => {
    const { owner, caregiver, household } = await createFamily(server);
    const { code } = await create(owner, household);
    const visible = (user: string) =>
      server.as(user, (tx) => value<number>(tx, "select count(*)::int from public.invites where code = $1", [code]));
    expect(await visible(owner)).toBe(1);
    expect(await visible(caregiver)).toBe(0);
  });

  it("lets the maker or the owner revoke a code", async () => {
    const { owner, caregiver, household } = await createFamily(server);
    const revoke = (user: string, code: string) =>
      server.as(user, (tx) => tx.query("select public.revoke_invite($1)", [code]));
    const { code } = await create(owner, household);
    await expect(revoke(caregiver, code)).rejects.toThrow(/invite not found/);
    await revoke(owner, code);
    expect(await accept(await server.createUser(), code)).toMatchObject({ message: "invite not found" });
    const theirs = await create(caregiver, household);
    await revoke(owner, theirs.code);
  });
});
