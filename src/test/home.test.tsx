import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import HomeScreen from "@/app/(tabs)/index";
import DiaperScreen from "@/app/diaper/[id]";
import FeedScreen from "@/app/feed/[id]";
import TummyScreen from "@/app/tummy/[id]";
import { addDays, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { createDiaper } from "@/domain/diapers";
import { startBottleFeed, startBreastFeed, stopFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import { failNextWrite, resetRepository, saved, seed } from "@/test/memoryRepository";
import { renderApp } from "@/test/renderApp";
import { router } from "@/test/router";
import { Overlay } from "@/ui/Overlay";
import { palette } from "@/ui/theme";

beforeEach(resetRepository);

/** Home as the app shows it, with the timer pill and the message bar over it. */
const home = (
  <>
    <HomeScreen />
    <Overlay />
  </>
);

const show = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("tab", { name }));
/** A running timer has its Stop and its time twice: first in the folder, when that is open, then floating. */
const buttons = (name: string | RegExp) => screen.findAllByRole("button", { name });
const press = async (name: string | RegExp) => fireEvent.press((await buttons(name))[0]!);
const pressFloating = async (name: string | RegExp) => fireEvent.press((await buttons(name)).at(-1)!);

const MINUTE = 60_000;
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();
const row = (id: string, nowIso: string) => ({ id, householdId: "house", babyId: "baby", nowIso });
const slept = (from: number, to: number | null) => ({ ...startSleep(row("s", ago(from))), endedAt: to == null ? null : ago(to) });

const fed = (id: string, from: number, to: number | null, side: "left" | "right" = "right") => {
  const feed = startBreastFeed({ ...row(id, ago(from)), side });
  return to == null ? feed : stopFeed(feed, ago(to));
};

it("turns the buttons into the timer, and back", async () => {
  await renderApp(home);
  await press("Left");
  expect(await buttons(/^Left, 0:/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Bottle" })).toBeNull();
  expect(saved.feeds()).toMatchObject([{ kind: "breast", endedAt: null }]);

  await press("Stop");
  expect(await screen.findByRole("button", { name: "Bottle" })).toBeTruthy();
  expect(saved.feeds()[0]?.endedAt).not.toBeNull();
  expect(screen.queryByRole("button", { name: /Undo|Continue/ })).toBeNull();
});

it("switches sides from the timer", async () => {
  await renderApp(home);
  await press("Left");
  await press("Right");
  expect(await buttons(/^Right, 0:/)).toBeTruthy();
  expect(saved.feeds()).toHaveLength(2);
  expect(saved.feeds().filter((feed) => feed.endedAt == null)).toHaveLength(1);
});

it("shows each tab's own buttons, and runs one timer at a time", async () => {
  await renderApp(home);
  await show("Sleep");
  expect(screen.queryByRole("button", { name: "Left" })).toBeNull();
  await press("Start sleep");
  expect(await buttons(/^Sleep, 0:/)).toBeTruthy();
  await show("Feed");
  expect(screen.getByRole("tab", { name: "Sleep, In progress" })).toBeTruthy();
  await press("Bottle");
  await screen.findByRole("tab", { name: "Feed, In progress" });
  expect(saved.sleeps()[0]?.endedAt).not.toBeNull();
});

it("logs a change in one tap on its tab, without ending a feed", async () => {
  await renderApp(home);
  await press("Left");
  await show("Change");
  await press("Dirty");
  expect(await screen.findByText("0m since last change")).toBeTruthy();
  expect(saved.diapers()).toMatchObject([{ kind: "poop" }]);
  expect(saved.feeds()).toMatchObject([{ endedAt: null }]);
});

const openBottle = () => startBottleFeed({ ...row("b", ago(5)), ml: 90, contents: "formula" });

it("stops a bottle with the amount on screen, even before it autosaves", async () => {
  seed.feeds(openBottle());
  await renderApp(home);
  await fireEvent.changeText(await screen.findByLabelText("Amount"), "120");
  await press("Stop");
  await waitFor(() => expect(saved.feeds()).toMatchObject([{ bottleMl: 120, endedAt: expect.any(String) }]));
});

it("does not put an old amount back after it was changed somewhere else", async () => {
  seed.feeds(openBottle());
  const { store } = await renderApp(home);
  await fireEvent.changeText(await screen.findByLabelText("Amount"), "9");
  await act(() => store.commit([{ kind: "feed", row: { ...openBottle(), bottleMl: 150 } }]));
  await press("Stop");
  await waitFor(() => expect(saved.feeds()).toMatchObject([{ bottleMl: 150, endedAt: expect.any(String) }]));
});

it("steps the amount by ten in the timer row", async () => {
  seed.feeds(openBottle());
  await renderApp(home);
  await press("10 ml more");
  await press("10 ml more");
  await press("10 ml less");
  expect(screen.getByLabelText("Amount").props.value).toBe("100");
  await press("Stop");
  await waitFor(() => expect(saved.feeds()).toMatchObject([{ bottleMl: 100, endedAt: expect.any(String) }]));
});

it("pauses and resumes a breastfeed in the timer row", async () => {
  await renderApp(home);
  await press("Left");
  await press("Pause");
  expect(await buttons(/^Left · Paused, 0:/)).toBeTruthy();
  await press("Resume");
  expect(await screen.findByRole("button", { name: "Pause" })).toBeTruthy();
  expect(saved.feeds()).toMatchObject([{ endedAt: null }]);
});

it("edits a running bottle in the usual form, without ending it", async () => {
  seed.feeds(openBottle());
  router.params = { id: "b" };
  await renderApp(<FeedScreen />);
  expect(screen.queryByText("Ended")).toBeNull();
  await fireEvent.press(screen.getByRole("radio", { name: "Breast milk" }));
  await press("Save");
  await waitFor(() => expect(saved.feeds()).toMatchObject([{ bottleContents: "breast_milk", endedAt: null }]));
});

it("says when a start was not saved, and tries the same one again", async () => {
  await renderApp(home);
  failNextWrite();
  await press("Right");
  await press("Try again");
  await buttons(/^Right, 0:/);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(saved.feeds()).toHaveLength(1);
});

describe("the list on Home", () => {
  it("shows the time since the last feed and the time between feeds", async () => {
    seed.feeds(fed("f1", 372, 360, "left"), fed("f2", 222, 210), fed("f3", 72, 63, "left"));
    seed.diapers(createDiaper({ ...row("d", ago(40)), kind: "pee" }));
    await renderApp(home);
    expect(screen.getByText("1h 12m since last feed")).toBeTruthy();
    expect(screen.getAllByText("2h 30m")).toHaveLength(2);
    expect(screen.queryByText("Wet")).toBeNull();
  });

  it("lists changes and sleep on their own tabs, and remembers the tab", async () => {
    seed.diapers(createDiaper({ ...row("d1", ago(160)), kind: "poop" }), createDiaper({ ...row("d2", ago(40)), kind: "pee" }));
    seed.sleeps(slept(206, 125));
    const view = await renderApp(home);
    await show("Sleep");
    expect(screen.getByText("Awake for 2h 5m")).toBeTruthy();
    await show("Change");
    expect(screen.getByText("40m since last change")).toBeTruthy();
    expect(screen.getByText("2h")).toBeTruthy();
    await view.unmount();
    await renderApp(home);
    expect(screen.getByText("40m since last change")).toBeTruthy();
  });

  it("does not guess at a change or a sleep nobody logged, but always shows the feed", async () => {
    seed.feeds(fed("f", 20 * 60, 20 * 60 - 9));
    seed.diapers(createDiaper({ ...row("d", ago(12 * 60 + 5)), kind: "pee" }));
    seed.sleeps(slept(16 * 60, 14 * 60 + 5));
    await renderApp(home);
    expect(screen.getByText("20h since last feed")).toBeTruthy();
    await show("Change");
    expect(screen.getByText("Not logged lately")).toBeTruthy();
    await show("Sleep");
    expect(screen.getByText("Not logged lately")).toBeTruthy();
  });

  it("marks a running feed in the list, and opens it from the timer", async () => {
    seed.feeds(fed("f1", 190, 180), fed("f2", 10, null, "left"));
    await renderApp(home);
    expect(screen.getByRole("button", { name: /, Left, In progress$/ })).toBeTruthy();
    expect(screen.getByText("In progress")).toBeTruthy();
    expect(screen.getByText("3h")).toBeTruthy();
    expect(screen.queryByText(/since last feed/)).toBeNull();
    await press(/^Left, 10:/);
    expect(router.push).toHaveBeenLastCalledWith("/feed/f2");
  });
});

it("makes the breast buttons look the same, and only says which one is next", async () => {
  seed.feeds(fed("f", 72, 63, "left"));
  await renderApp(home);
  const look = (name: string) =>
    JSON.stringify(screen.getByRole("button", { name }).children.map((child) => (typeof child === "string" ? child : child.toJSON())));
  expect(look("Left")).toContain(`"backgroundColor":"${palette.night.feed}"`);
  expect(look("Right, Next").replace("Right", "Left").replace('"R"', '"L"')).toBe(look("Left"));
});

describe("the floating timer on Home", () => {
  it("shows on every tab, and opens the one with the controls", async () => {
    seed.feeds(fed("f", 10, null, "left"));
    await renderApp(home);
    expect(screen.getAllByRole("button", { name: "Stop" })).toHaveLength(2);
    for (const tab of ["Change", "Sleep", "Tummy"]) {
      await show(tab);
      expect(screen.getByRole("button", { name: /^Left, 10:/ })).toBeTruthy();
      expect(screen.getAllByRole("button", { name: "Stop" })).toHaveLength(1);
    }
    await pressFloating(/^Left, 10:/);
    expect(await screen.findByRole("button", { name: "Pause" })).toBeTruthy();
  });

  it("stops from another tab", async () => {
    seed.feeds(fed("f", 10, null));
    await renderApp(home);
    await show("Change");
    await press("Stop");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Stop" })).toBeNull());
    expect(saved.feeds()[0]?.endedAt).not.toBeNull();
  });

  it("keeps an amount that was typed just before it stopped the bottle", async () => {
    seed.feeds(openBottle());
    await renderApp(home);
    await fireEvent.changeText(await screen.findByLabelText("Amount"), "120");
    await pressFloating("Stop");
    await waitFor(() => expect(saved.feeds()).toMatchObject([{ bottleMl: 120, endedAt: expect.any(String) }]));
  });
});

it("asks about a sleep that has run past 14 hours and takes the wake time", async () => {
  seed.sleeps(slept(14 * 60 + 5, null));
  await renderApp(home);
  expect(screen.getByText("Still sleeping?")).toBeTruthy();
  await press("Set wake time");
  await press("Save");
  await waitFor(() => expect(screen.queryByText("Still sleeping?")).toBeNull());
  expect(saved.sleeps()[0]?.endedAt).not.toBeNull();
});

it("does not ask before then", async () => {
  seed.sleeps(slept(13 * 60 + 55, null));
  await renderApp(home);
  expect(screen.queryByText("Still sleeping?")).toBeNull();
});

it("hides sleep when it is not tracked, even if its tab was the last one open", async () => {
  seed.setting("trackSleep", "off");
  seed.setting("homeTab", "sleep");
  seed.sleeps(slept(30, 10));
  seed.feeds(fed("f", 72, 63));
  await renderApp(home);
  expect(screen.queryByRole("tab", { name: "Sleep" })).toBeNull();
  expect(screen.getByText("1h 12m since last feed")).toBeTruthy();
});

it("still shows a sleep a partner started when sleep is not tracked", async () => {
  seed.setting("trackSleep", "off");
  seed.sleeps(slept(30, null));
  await renderApp(home);
  await show("Sleep, In progress");
  await press("Stop");
  await waitFor(() => expect(screen.queryByRole("tab", { name: /^Sleep/ })).toBeNull());
  expect(saved.sleeps()[0]?.endedAt).not.toBeNull();
});

const ask = jest.spyOn(Alert, "alert");
const answer = (label: string) => act(async () => ask.mock.lastCall?.[2]?.find(({ text }) => text === label)?.onPress?.());

it("asks before deleting, because there is no undo", async () => {
  seed.feeds(fed("f", 72, 63));
  router.params = { id: "f" };
  await renderApp(<FeedScreen />);
  await press("Delete");
  await answer("Cancel");
  expect(saved.feeds()).toHaveLength(1);
  await press("Delete");
  await answer("Delete");
  await waitFor(() => expect(saved.feeds()).toEqual([]));
});

it("edits a change in the change color, and a feed without asking which side was first", async () => {
  seed.diapers(createDiaper({ ...row("d", ago(40)), kind: "poop" }));
  router.params = { id: "d" };
  const view = await renderApp(<DiaperScreen />);
  expect(screen.getByRole("radio", { name: "Dirty" })).toHaveStyle({ backgroundColor: palette.night.change });
  await view.unmount();

  seed.feeds(fed("f", 72, 63));
  router.params = { id: "f" };
  await renderApp(<FeedScreen />);
  expect(screen.getByLabelText("Right (minutes)")).toBeTruthy();
  expect(screen.queryByText("Right first")).toBeNull();
});

describe("the Tummy tab", () => {
  it("is the fourth one, and replaces the All tab an older build may have saved", async () => {
    seed.setting("homeTab", "all");
    await renderApp(home);
    expect(screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel)).toEqual(["Feed", "Change", "Sleep", "Tummy"]);
    expect(screen.getByRole("tab", { name: "Feed" }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it("times tummy time, and ends a feed that was running", async () => {
    seed.feeds(fed("f", 10, null));
    await renderApp(home);
    await show("Tummy");
    await press("Start");
    await screen.findByRole("tab", { name: "Tummy, In progress" });
    expect(saved.feeds()[0]?.endedAt).not.toBeNull();
    expect(saved.tummies()).toMatchObject([{ endedAt: null }]);
    await press("Stop");
    expect(await screen.findByRole("button", { name: "Start" })).toBeTruthy();
    expect(saved.tummies()[0]?.endedAt).not.toBeNull();
  });

  it("logs a length in one tap, without touching a running sleep, and adds up the day", async () => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"], now: new Date(2026, 10, 10, 15) });
    try {
      seed.sleeps(slept(30, null));
      await renderApp(home);
      await show("Tummy");
      await press("Log 3 min");
      await screen.findByText("3m today");
      expect(screen.getByText("once, last one 0m ago")).toBeTruthy();
      await press("Log 5 min");
      await screen.findByText("8m today");
      expect(screen.getByText("2 times, last one 0m ago")).toBeTruthy();
      expect(saved.sleeps()).toMatchObject([{ endedAt: null }]);
      expect(saved.tummies().map((each) => Date.parse(each.endedAt ?? "") - Date.parse(each.startedAt))).toEqual([3 * MINUTE, 5 * MINUTE]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("is hidden when it is not tracked, unless a partner's is running", async () => {
    seed.setting("trackTummy", "off");
    seed.setting("homeTab", "tummy");
    const view = await renderApp(home);
    expect(screen.queryByRole("tab", { name: "Tummy" })).toBeNull();
    expect(screen.getByRole("button", { name: "Bottle" })).toBeTruthy();
    await view.unmount();
    seed.tummies(startSleep(row("t", ago(2))));
    await renderApp(home);
    expect(screen.getByRole("tab", { name: "Tummy, In progress" })).toBeTruthy();
  });
});

describe("adding to a day", () => {
  const day = (back: number) => addDays(todayDateKey(), -back);
  const noon = (back: number) => localDateTimeToIso(day(back), "12:00");

  it("has a button on every day, and always one for today", async () => {
    seed.diapers(createDiaper({ ...row("d1", noon(1)), kind: "pee" }), createDiaper({ ...row("d3", noon(3)), kind: "pee" }));
    await renderApp(home);
    for (const [tab, name, path] of [
      ["Feed", "Add a feed, Today", "/feed/new"],
      ["Sleep", "Add a sleep, Today", "/sleep/new"],
      ["Tummy", "Add tummy time, Today", "/tummy/new"],
      ["Change", "Add a change, Today", "/diaper/new"],
    ] as const) {
      await show(tab);
      await press(name);
      expect(router.push).toHaveBeenLastCalledWith(path);
    }
    await press("Add a change, Yesterday");
    expect(router.push).toHaveBeenLastCalledWith(`/diaper/new?day=${day(1)}`);
    expect(screen.getAllByRole("button", { name: /^Add a change/ })).toHaveLength(3);
  });

  it("opens on that day and saves only once a time is picked", async () => {
    router.params = { id: "new", day: day(2) };
    await renderApp(<DiaperScreen />);
    await press("Save");
    expect(await screen.findByText("Check the date and time.")).toBeTruthy();
    expect(saved.diapers()).toEqual([]);
    expect(screen.getByRole("button", { name: "Changed at, Time" }).props.accessibilityValue).toEqual({ text: "Choose a time" });
  });

  it("starts from now when it is for today", async () => {
    router.params = { id: "new" };
    await renderApp(<TummyScreen />);
    expect(screen.getByLabelText("Minutes").props.value).toBe("5");
    await press("Save");
    await waitFor(() => expect(saved.tummies()).toHaveLength(1));
  });
});

it("loads older entries at the end of the list", async () => {
  seed.diapers(...Array.from({ length: 70 }, (_, i) => createDiaper({ ...row(`d${i}`, ago(60 * (i + 1))), kind: "pee" })));
  seed.setting("homeTab", "change");
  await renderApp(home);
  const list = () => screen.getByTestId("entries");
  expect(list().props.data).toHaveLength(30);
  await fireEvent(list(), "endReached");
  expect(list().props.data).toHaveLength(60);
  await fireEvent(list(), "endReached");
  expect(list().props.data).toHaveLength(70);
});

describe("editing an entry", () => {
  const edit = async () => {
    router.back.mockClear();
    ask.mockClear();
    seed.feeds(fed("f", 72, 63));
    router.params = { id: "f" };
    const app = await renderApp(<FeedScreen />);
    await fireEvent.changeText(screen.getByLabelText("Note"), "sleepy");
    return app;
  };

  it("writes nothing until Save, then goes back", async () => {
    await edit();
    expect(saved.feeds()).toMatchObject([{ note: null }]);
    await press("Save");
    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(saved.feeds()).toMatchObject([{ note: "sleepy" }]);
  });

  it("asks before leaving with changes, and drops them only on Discard", async () => {
    await edit();
    await press("Back");
    await answer("Keep editing");
    expect(router.back).not.toHaveBeenCalled();
    await press("Back");
    await answer("Discard");
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(saved.feeds()).toMatchObject([{ note: null }]);
  });

  it("keeps what a partner changed meanwhile in another field", async () => {
    const { store } = await edit();
    const [feed] = saved.feeds();
    if (!feed) throw new Error("no feed");
    await act(() => store.commit([{ kind: "feed", row: { ...feed, kind: "bottle", segments: [], bottleMl: 80, bottleContents: "formula" } }]));
    await press("Save");
    await waitFor(() => expect(saved.feeds()).toMatchObject([{ kind: "bottle", bottleMl: 80, note: "sleepy" }]));
  });

  it("stays on the form when saving fails", async () => {
    await edit();
    failNextWrite();
    await press("Save");
    expect(await screen.findByText("That was not saved.")).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Note").props.value).toBe("sleepy");
  });
});
