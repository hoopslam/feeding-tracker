import { act, fireEvent, screen } from "@testing-library/react-native";

import HomeScreen from "@/app/(tabs)/index";
import { createDiaper } from "@/domain/diapers";
import { startBreastFeed, stopFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import { failNextWrite, resetRepository, saved, seed } from "@/test/memoryRepository";
import { renderApp } from "@/test/renderApp";
import { router } from "@/test/router";
import { palette } from "@/ui/theme";

beforeEach(resetRepository);

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("button", { name }));

it("starts, stops, and undoes the stop", async () => {
  await renderApp(<HomeScreen />);
  await press("Left");
  expect(await screen.findByText("Left started")).toBeTruthy();
  expect(saved.feeds()).toMatchObject([{ kind: "breast", endedAt: null }]);

  await press("Stop");
  expect(await screen.findByText("Left stopped")).toBeTruthy();
  expect(saved.feeds()[0]?.endedAt).not.toBeNull();

  await press("Undo");
  expect(await screen.findByRole("button", { name: "Stop" })).toBeTruthy();
  expect(saved.feeds()).toMatchObject([{ endedAt: null }]);
});

it("runs one timer at a time, and one undo restores both", async () => {
  await renderApp(<HomeScreen />);
  await press("Sleep");
  await press("Bottle");
  await screen.findByText("Sleep stopped · Bottle started");
  expect(saved.sleeps()[0]?.endedAt).not.toBeNull();

  await press("Undo");
  await screen.findByText("Sleeping");
  expect(saved.sleeps()[0]?.endedAt).toBeNull();
  expect(saved.feeds()).toEqual([]);
});

it("logs a change in two taps", async () => {
  await renderApp(<HomeScreen />);
  await press("Change");
  await press("Dirty");
  await screen.findByRole("button", { name: "Undo" });
  expect(saved.diapers()).toMatchObject([{ kind: "poop" }]);
});

it("stops a bottle with the amount on screen, even before it autosaves", async () => {
  await renderApp(<HomeScreen />);
  await press("Bottle");
  await fireEvent.changeText(await screen.findByLabelText("Amount"), "120");
  await press("Stop");
  await screen.findByText("Bottle stopped");
  expect(saved.feeds()).toMatchObject([{ bottleMl: 120 }]);
});

it("does not put an old amount back after it was changed somewhere else", async () => {
  const { store } = await renderApp(<HomeScreen />);
  await press("Bottle");
  await fireEvent.changeText(await screen.findByLabelText("Amount"), "9");
  const [bottle] = saved.feeds();
  if (!bottle) throw new Error("no bottle");
  await act(() => store.commit([{ kind: "feed", row: { ...bottle, bottleMl: 150 } }]));
  await press("Stop");
  await screen.findByText("Bottle stopped");
  expect(saved.feeds()).toMatchObject([{ bottleMl: 150 }]);
});

it("says when a start was not saved, and tries the same one again", async () => {
  await renderApp(<HomeScreen />);
  failNextWrite();
  await press("Right");
  await press("Try again");
  await screen.findByText("Right started");
  expect(saved.feeds()).toHaveLength(1);
});

const MINUTE = 60_000;
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();
const row = (id: string, nowIso: string) => ({ id, householdId: "house", babyId: "baby", nowIso });
const slept = (from: number, to: number | null) => ({ ...startSleep(row("s", ago(from))), endedAt: to == null ? null : ago(to) });

describe("the strip under the dock", () => {
  it("shows dashes before anything is logged", async () => {
    await renderApp(<HomeScreen />);
    for (const name of ["Since last feed", "Change", "Awake"]) expect(screen.getByLabelText(`${name}: —`)).toBeTruthy();
  });

  it("shows only how long the baby has been awake, and opens each entry", async () => {
    seed.sleeps(slept(206, 125));
    seed.diapers(createDiaper({ ...row("d", ago(40)), kind: "pee" }));
    seed.feeds(stopFeed(startBreastFeed({ ...row("f", ago(72)), side: "right" }), ago(63)));
    await renderApp(<HomeScreen />);
    expect(screen.getByLabelText(/^Since last feed: 1h 12m\. Right 9m · /)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Awake: 2h 5m"));
    expect(router.push).toHaveBeenLastCalledWith("/sleep/s");
    await fireEvent.press(screen.getByLabelText("Change: 40m"));
    expect(router.push).toHaveBeenLastCalledWith("/diaper/d");
  });

  it("does not guess at a change or a sleep nobody logged, but always shows the feed", async () => {
    seed.sleeps(slept(16 * 60, 14 * 60 + 5));
    seed.diapers(createDiaper({ ...row("d", ago(12 * 60 + 5)), kind: "pee" }));
    seed.feeds(stopFeed(startBreastFeed({ ...row("f", ago(20 * 60)), side: "right" }), ago(20 * 60 - 9)));
    await renderApp(<HomeScreen />);
    expect(screen.getByLabelText("Awake: —. not logged lately")).toBeTruthy();
    expect(screen.getByLabelText("Change: —. not logged lately")).toBeTruthy();
    expect(screen.getByLabelText(/^Since last feed: 20h/)).toBeTruthy();
  });

  it("keeps its columns while a timer runs", async () => {
    await renderApp(<HomeScreen />);
    await press("Sleep");
    expect(await screen.findByLabelText("Awake: Asleep")).toBeTruthy();
    await press("Left");
    expect(await screen.findByLabelText(/^Since last feed: Feeding\. Since /)).toBeTruthy();
  });
});

it("fills both breast buttons alike and rings the one to use next", async () => {
  seed.feeds(stopFeed(startBreastFeed({ ...row("f", ago(72)), side: "left" }), ago(63)));
  await renderApp(<HomeScreen />);
  const look = (name: string) => JSON.stringify(screen.getByRole("button", { name }).children.map((child) => typeof child === "string" ? child : child.toJSON()));
  expect(look("Left")).toContain(`"backgroundColor":"${palette.night.feed}"`);
  expect(look("Right, Next")).toContain(`"backgroundColor":"${palette.night.feed}"`);
  expect(look("Right, Next")).toContain(`"borderColor":"${palette.night.feedText}"`);
  expect(look("Left")).not.toContain(`"borderColor":"${palette.night.feedText}"`);
});

it("asks about a sleep that has run past 14 hours and takes the wake time", async () => {
  seed.sleeps(slept(14 * 60 + 5, null));
  await renderApp(<HomeScreen />);
  expect(screen.getByText("Still sleeping?")).toBeTruthy();
  await press("Set wake time");
  await press("Save");
  await screen.findByText("Sleep stopped");
  expect(saved.sleeps()[0]?.endedAt).not.toBeNull();
  await press("Undo");
  await screen.findByText("Still sleeping?");
});

it("does not ask before then", async () => {
  seed.sleeps(slept(13 * 60 + 55, null));
  await renderApp(<HomeScreen />);
  expect(screen.queryByText("Still sleeping?")).toBeNull();
});

it("offers a change right after a feed, and not after a sleep", async () => {
  await renderApp(<HomeScreen />);
  await press("Left");
  await press("Stop");
  await press("Wet");
  await screen.findByText("Wet logged");
  expect(saved.diapers()).toMatchObject([{ kind: "pee" }]);

  await press("Sleep");
  await press("Stop");
  await screen.findByText("Sleep stopped");
  expect(screen.queryByRole("button", { name: "Wet" })).toBeNull();
});

it("hides sleep when it is not tracked, and keeps the entries", async () => {
  seed.setting("trackSleep", "off");
  seed.sleeps(slept(30, 10));
  await renderApp(<HomeScreen />);
  expect(screen.queryByRole("button", { name: "Sleep" })).toBeNull();
  expect(screen.queryByLabelText(/^Awake/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Continue Sleep" })).toBeNull();
  expect(screen.getByText("Sleep 20m")).toBeTruthy();
});
