/**
 * Seed the shared "Henry test" household through the public Supabase API.
 *
 * Uses the publishable key from src/sync/config.ts, email/password sign-in
 * (the same project a new parent signs up on), then create_household,
 * create_invite, and ordinary inserts. No service-role key. No SQL.
 *
 * Credentials come from the environment or scripts/.henry-test.local
 * (gitignored): HENRY_TEST_EMAIL and HENRY_TEST_PASSWORD. Optional
 * HENRY_TEST_OTP finishes a 6-digit code. HENRY_TEST_CONFIRM_URL is the
 * confirm link from the signup mail; the script follows it like the app would.
 *
 * Reruns keep the same household and baby, soft-delete rows tagged
 * henry-test-seed, write the schedule again, and print a new join code.
 *
 *   node scripts/seed-henry.mjs
 */

import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://mzcywfgoueflqorpaoil.supabase.co";
const SUPABASE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_vm8sVDnfNksj2j9vKeMwNg_ju_2ivST";

const HOUSEHOLD_NAME = "Henry test";
const BABY_NAME = "Henry";
const MARK = "henry-test-seed";
const BABY_ID = "00000000-0000-4000-8000-0000000000b1";
const BIRTH = "2026-08-27";
const END_DAY = "2026-10-28";
const BIRTH_WEIGHT = 3200;
const END_WEIGHT = 6290;

loadLocalEnv(new URL("./.henry-test.local", import.meta.url));

const email = process.env.HENRY_TEST_EMAIL?.trim() ?? "";
const password = process.env.HENRY_TEST_PASSWORD ?? "";
const otp = process.env.HENRY_TEST_OTP?.trim() ?? "";

if (process.argv.includes("--plan")) {
  printPlan();
  process.exit(0);
}

if (!email || !password) {
  console.error("Set HENRY_TEST_EMAIL and HENRY_TEST_PASSWORD. They are not stored in the repo.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const session = await signIn();
const userId = session.user.id;
const householdId = await ensureHousehold();
await upsertBaby(householdId, userId);
await clearTagged(householdId);

const schedule = buildSchedule();
await writeChunked("weights", schedule.weights.map((row) => weightRow(row, householdId, userId)));
await writeChunked("feeds", schedule.feeds.map((row) => feedRow(row, householdId, userId)));
await writeChunked("diapers", schedule.diapers.map((row) => diaperRow(row, householdId, userId)));

const invite = await supabase.rpc("create_invite");
if (invite.error || !invite.data?.code) {
  fail(`create_invite failed: ${invite.error?.message ?? "no code returned"}`);
}

console.log(
  JSON.stringify(
    {
      household: HOUSEHOLD_NAME,
      baby: BABY_NAME,
      joinCode: invite.data.code,
      expiresAt: invite.data.expires_at,
      weights: schedule.weights.length,
      feeds: schedule.feeds.length,
      diapers: schedule.diapers.length,
      lastWeightG: schedule.weights.at(-1)?.grams ?? null,
    },
    null,
    2,
  ),
);

async function signIn() {
  if (otp) {
    const types = ["email", "signup", "magiclink"];
    for (const type of types) {
      const verified = await supabase.auth.verifyOtp({ email, token: otp, type });
      if (!verified.error && verified.data.session) return verified.data.session;
    }
    fail("HENRY_TEST_OTP was set, but the public verifyOtp call did not return a session.");
  }

  const existing = await supabase.auth.signInWithPassword({ email, password });
  if (existing.data.session) return existing.data.session;

  const created = await supabase.auth.signUp({ email, password });
  if (created.data.session) return created.data.session;

  const again = await supabase.auth.signInWithPassword({ email, password });
  if (again.data.session) return again.data.session;

  const confirmUrl = process.env.HENRY_TEST_CONFIRM_URL?.trim() ?? "";
  if (confirmUrl) {
    const confirmed = await sessionFromConfirmLink(confirmUrl);
    if (confirmed) return confirmed;
  }

  const reason = again.error?.message || created.error?.message || existing.error?.message || "no session";
  fail(
    [
      `Could not open a session for the test parent (${reason}).`,
      "This script only has the public publishable key, the same one shipped in the app.",
      "If the project requires email confirmation, set HENRY_TEST_OTP to the code from that mail and rerun.",
      "A service-role key would bypass that, and this script will not use one.",
    ].join(" "),
  );
}

async function sessionFromConfirmLink(confirmUrl) {
  const response = await fetch(confirmUrl, {
    redirect: "manual",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  const location = response.headers.get("location") ?? "";
  const hash = location.split("#")[1] ?? "";
  const params = new URLSearchParams(hash);
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (!accessToken || !refreshToken) return null;
  const next = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  return next.data.session;
}

async function ensureHousehold() {
  const listed = await supabase
    .from("household_members")
    .select("household_id, joined_at, households(name)")
    .eq("user_id", userId);
  if (listed.error) fail(`Could not list memberships: ${listed.error.message}`);

  const mine = (listed.data ?? []).find((row) => row.households?.name === HOUSEHOLD_NAME);
  if (mine) return mine.household_id;

  if ((listed.data ?? []).length > 0) {
    fail(
      "This account already belongs to a household that is not Henry test. create_invite always uses the earliest household, so the script will not create another one on this user.",
    );
  }

  const created = await supabase.rpc("create_household", {
    household_name: HOUSEHOLD_NAME,
    display_name: "Test parent",
  });
  if (created.error || !created.data) fail(`create_household failed: ${created.error?.message ?? "no id"}`);
  return created.data;
}

async function upsertBaby(householdId, userId) {
  const now = new Date().toISOString();
  const result = await supabase.from("babies").upsert(
    {
      id: BABY_ID,
      household_id: householdId,
      name: BABY_NAME,
      sex: "male",
      birth_date: BIRTH,
      birth_time: null,
      birth_weight_g: BIRTH_WEIGHT,
      created_by: userId,
      created_at: seoulIso(BIRTH, 7 * 60),
      deleted_at: null,
      updated_at: now,
    },
    { onConflict: "id" },
  );
  if (result.error) fail(`Baby upsert failed: ${result.error.message}`);
}

async function clearTagged(householdId) {
  for (const table of ["feeds", "diapers", "weights"]) {
    const result = await supabase
      .from(table)
      .update({ deleted_at: new Date().toISOString() })
      .eq("household_id", householdId)
      .eq("note", MARK)
      .is("deleted_at", null);
    if (result.error) fail(`Could not soft-delete previous ${table}: ${result.error.message}`);
  }
}

async function writeChunked(table, rows) {
  const size = 200;
  for (let index = 0; index < rows.length; index += size) {
    const result = await supabase.from(table).upsert(rows.slice(index, index + size), { onConflict: "id" });
    if (result.error) fail(`${table} upsert failed: ${result.error.message}`);
  }
}

function weightRow(row, householdId, userId) {
  return {
    id: rowId(0x80000 + row.n),
    household_id: householdId,
    baby_id: BABY_ID,
    measured_on: row.day,
    weight_g: row.grams,
    note: MARK,
    created_by: userId,
    created_at: seoulIso(row.day, row.minute),
    deleted_at: null,
  };
}

function feedRow(row, householdId, userId) {
  const breast = row.kind === "breast";
  return {
    id: rowId(0x10000 + row.n),
    household_id: householdId,
    baby_id: BABY_ID,
    kind: row.kind,
    started_at: row.startedAt,
    ended_at: row.endedAt,
    segments: breast ? [{ side: row.side, startedAt: row.startedAt, endedAt: row.endedAt }] : [],
    bottle_ml: breast ? null : row.ml,
    bottle_contents: breast ? null : "formula",
    note: MARK,
    created_by: userId,
    created_at: row.startedAt,
    deleted_at: null,
  };
}

function diaperRow(row, householdId, userId) {
  return {
    id: rowId(0x40000 + row.n),
    household_id: householdId,
    baby_id: BABY_ID,
    kind: row.kind,
    at: row.at,
    poop_color: row.kind === "pee" ? null : row.color,
    note: MARK,
    created_by: userId,
    created_at: row.at,
    deleted_at: null,
  };
}

function buildSchedule() {
  const rng = mulberry32(20260827);
  const end = scheduleEnd();
  const feeds = [];
  let cursor = { day: BIRTH, minute: 8 * 60 };
  let breast = 0;
  let side = "left";
  while (compare(cursor, end) < 0 && feeds.length < 2000) {
    const phase2 = cursor.day >= "2026-10-07";
    const interval = phase2 ? 180 + Math.floor(rng() * 61) : 120 + Math.floor(rng() * 61);
    const asBreast = breast < 12 && rng() < 0.02;
    const startedAt = seoulIso(cursor.day, cursor.minute);
    if (asBreast) {
      const minutes = 8 + Math.floor(rng() * 11);
      const ended = addMinutes(cursor, minutes);
      feeds.push({
        n: feeds.length + 1,
        kind: "breast",
        side,
        startedAt,
        endedAt: seoulIso(ended.day, ended.minute),
      });
      side = side === "left" ? "right" : "left";
      breast += 1;
    } else {
      const ml = phase2 ? 110 + Math.floor(rng() * 21) : 70 + Math.floor(rng() * 21);
      const ended = addMinutes(cursor, 12);
      feeds.push({
        n: feeds.length + 1,
        kind: "bottle",
        ml,
        startedAt,
        endedAt: seoulIso(ended.day, ended.minute),
      });
    }
    cursor = addMinutes(cursor, interval);
  }

  const diapers = [];
  for (let age = 0; age <= daysBetween(BIRTH, end.day); age += 1) {
    const day = addDays(BIRTH, age);
    let wets = wetTarget(age, rng);
    let dirties = dirtyTarget(age, rng);
    const color = dirtyColor(age, rng);
    let both = wets > 0 && dirties > 0 && rng() < 0.45 ? 1 : 0;
    if (age < 14 && wets > 1 && dirties > 1 && rng() < 0.5) both = 2;
    both = Math.min(both, wets, dirties);
    wets -= both;
    dirties -= both;
    const events = [];
    for (let n = 0; n < wets; n += 1) events.push("pee");
    for (let n = 0; n < dirties; n += 1) events.push("poop");
    for (let n = 0; n < both; n += 1) events.push("both");
    events.forEach((kind, index) => {
      const slot = Math.floor(((index + 0.5) * 20 * 60) / events.length);
      const minute = Math.min(23 * 60 + 40, 2 * 60 + slot + Math.floor((rng() - 0.5) * 40));
      if (compare({ day, minute }, end) >= 0) return;
      diapers.push({
        n: diapers.length + 1,
        kind,
        color: kind === "pee" ? null : color,
        at: seoulIso(day, Math.max(0, minute)),
      });
    });
  }

  const weighDays = [];
  for (let day = 0; day <= 62; day += 3) weighDays.push(day);
  if (weighDays.at(-1) !== 62) weighDays.push(62);
  const grams = weighDays.map((day, index) => {
    if (index === 0) return BIRTH_WEIGHT;
    if (index === weighDays.length - 1) return END_WEIGHT;
    const base = BIRTH_WEIGHT + ((END_WEIGHT - BIRTH_WEIGHT) * day) / 62;
    return Math.round(base + (rng() - 0.5) * 70);
  });
  grams[0] = BIRTH_WEIGHT;
  grams[grams.length - 1] = END_WEIGHT;
  for (let index = 1; index < grams.length - 1; index += 1) {
    const floor = grams[index - 1] + 25;
    const ceiling = END_WEIGHT - 25 * (grams.length - 1 - index);
    grams[index] = Math.min(ceiling, Math.max(floor, grams[index]));
  }
  const weights = weighDays
    .map((offset, index) => ({ n: index + 1, day: addDays(BIRTH, offset), grams: grams[index], minute: 7 * 60 + 30 }))
    .filter((row) => compare({ day: row.day, minute: row.minute }, end) < 0 || row.day === END_DAY);
  const last = weights.at(-1);
  if (last && last.day === END_DAY && compare({ day: last.day, minute: last.minute }, end) >= 0) {
    last.minute = Math.max(0, end.minute - 10);
  }

  return { feeds, diapers, weights };
}

function wetTarget(age, rng) {
  if (age <= 1) return 2 + Math.floor(rng() * 2);
  if (age <= 4) return 4 + Math.floor(rng() * 2);
  return 6 + Math.floor(rng() * 3);
}

function dirtyTarget(age, rng) {
  if (age <= 1) return 3 + Math.floor(rng() * 2);
  if (age <= 6) return 3 + Math.floor(rng() * 3);
  if (age <= 40) return 2 + Math.floor(rng() * 3);
  return 1 + Math.floor(rng() * 2);
}

function dirtyColor(age, rng) {
  if (age <= 1) return "black";
  if (age <= 3) return rng() < 0.5 ? "green" : "black";
  if (age <= 30) return rng() < 0.8 ? "yellow" : "green";
  return rng() < 0.75 ? "yellow" : "brown";
}

function scheduleEnd() {
  const now = seoulNow();
  if (now.day < END_DAY) return { day: END_DAY, minute: 8 * 60 };
  if (now.day > END_DAY) return { day: END_DAY, minute: 23 * 60 + 50 };
  return now;
}

function seoulNow() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const pick = (type) => parts.find((part) => part.type === type)?.value ?? "00";
  return { day: `${pick("year")}-${pick("month")}-${pick("day")}`, minute: Number(pick("hour")) * 60 + Number(pick("minute")) };
}

function seoulIso(day, minute) {
  const hour = Math.floor(minute / 60);
  const mins = minute % 60;
  return `${day}T${String(hour).padStart(2, "0")}:${String(mins).padStart(2, "0")}:00+09:00`;
}

function addDays(day, count) {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + count));
  return next.toISOString().slice(0, 10);
}

function daysBetween(start, end) {
  const [ys, ms, ds] = start.split("-").map(Number);
  const [ye, me, de] = end.split("-").map(Number);
  return Math.round((Date.UTC(ye, me - 1, de) - Date.UTC(ys, ms - 1, ds)) / 86_400_000);
}

function addMinutes(cursor, amount) {
  let minute = cursor.minute + amount;
  let day = cursor.day;
  while (minute >= 24 * 60) {
    minute -= 24 * 60;
    day = addDays(day, 1);
  }
  return { day, minute };
}

function compare(left, right) {
  if (left.day !== right.day) return left.day < right.day ? -1 : 1;
  return left.minute - right.minute;
}

function rowId(n) {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function loadLocalEnv(url) {
  const path = url.pathname;
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

function printPlan() {
  const schedule = buildSchedule();
  const bottles = schedule.feeds.filter((row) => row.kind === "bottle");
  const phase1 = bottles.filter((row) => row.startedAt < "2026-10-07");
  const phase2 = bottles.filter((row) => row.startedAt >= "2026-10-07");
  console.log(
    JSON.stringify(
      {
        weights: schedule.weights.length,
        firstWeight: schedule.weights[0],
        lastWeight: schedule.weights.at(-1),
        feeds: schedule.feeds.length,
        breast: schedule.feeds.filter((row) => row.kind === "breast").length,
        phase1Ml: [Math.min(...phase1.map((row) => row.ml)), Math.max(...phase1.map((row) => row.ml))],
        phase2Ml: [Math.min(...phase2.map((row) => row.ml)), Math.max(...phase2.map((row) => row.ml))],
        diapers: schedule.diapers.length,
        end: scheduleEnd(),
      },
      null,
      2,
    ),
  );
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
