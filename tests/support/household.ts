import { randomUUID } from "node:crypto";

import { value, type TestServer } from "./server";

/** A household with an owner, one caregiver who joined by invite, and a baby. */
export async function createFamily(server: TestServer) {
  const owner = await server.createUser("owner@example.com");
  const caregiver = await server.createUser("caregiver@example.com");
  const household = await server.as(owner, (tx) =>
    value<string>(tx, "select public.create_household('Family', 'Owner')"),
  );
  await join(server, household, owner, caregiver);
  const baby = await addBaby(server, owner, household);
  return { owner, caregiver, household, baby };
}

export async function join(server: TestServer, household: string, inviter: string, guest: string): Promise<void> {
  const invite = await server.as(inviter, (tx) =>
    value<{ code: string }>(tx, "select public.create_invite($1::uuid)", [household]),
  );
  await server.as(guest, (tx) => value(tx, "select public.accept_invite($1, 'Guest')", [invite.code]));
}

export async function addBaby(server: TestServer, user: string, household: string): Promise<string> {
  const id = randomUUID();
  await server.as(user, (tx) =>
    tx.query(
      `insert into public.babies (id, household_id, name, sex, birth_date, birth_weight_g, created_by)
       values ($1, $2, 'Baby', 'female', '2026-10-01', 3300, $3)`,
      [id, household, user],
    ),
  );
  return id;
}

export async function addDiaper(
  server: TestServer,
  user: string,
  household: string,
  baby: string,
  at = new Date().toISOString(),
): Promise<string> {
  const id = randomUUID();
  await server.as(user, (tx) =>
    tx.query(
      `insert into public.diapers (id, household_id, baby_id, kind, at, created_by) values ($1, $2, $3, 'pee', $4, $5)`,
      [id, household, baby, at, user],
    ),
  );
  return id;
}
