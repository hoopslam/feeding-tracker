import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Share } from "react-native";

import DataScreen from "@/app/(tabs)/growth";
import SettingsScreen from "@/app/(tabs)/settings";
import { addDays, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { createDiaper } from "@/domain/diapers";
import { startSleep } from "@/domain/sleep";
import { finishedTummy } from "@/domain/tummy";
import { memoryRepository, resetRepository, seed } from "@/test/memoryRepository";
import { renderApp } from "@/test/renderApp";

const today = todayDateKey();
const row = (id: string, nowIso: string) => ({ id, householdId: "house", babyId: "baby", nowIso });
const yesterday = (time: string) => localDateTimeToIso(addDays(today, -1), time);

beforeEach(() => {
  resetRepository();
  seed.sleeps({ ...startSleep(row("s", yesterday("10:00"))), endedAt: yesterday("12:00") });
  seed.diapers(createDiaper({ ...row("d", localDateTimeToIso(today, "00:00")), kind: "poop" }));
});

const headers = () => screen.getAllByRole("header").map((header) => header.props.children);

it("lists the cards in order", async () => {
  await renderApp(<DataScreen />);
  expect(headers()).toEqual(["Data", "Today so far", "Daily rhythm", "Worth noticing", "Trends", "Feeds", "Weight", "Height", "So far"]);
  expect(screen.getByLabelText("Changes: 1. 0 wet · 1 dirty")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Sleep" }));
  expect(screen.getByLabelText("Longest sleep: 2h")).toBeTruthy();
  expect(screen.getByLabelText("Sleep per day: Not enough sleep logged")).toBeTruthy();
});

it("shows a day's totals in the rhythm card, and a week further back", async () => {
  await renderApp(<DataScreen />);
  expect(screen.getByText("Feeds 0 · Changes 1 · Asleep 0m")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Yesterday" }));
  expect(screen.getByText("Feeds 0 · Changes 0 · Asleep 2h")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Previous 7 days" }));
  expect(screen.queryByRole("button", { name: "Yesterday" })).toBeNull();
});

it("leaves sleep out when it is not tracked", async () => {
  seed.setting("trackSleep", "off");
  await renderApp(<DataScreen />);
  expect(headers()).not.toContain("Sleep");
  expect(screen.queryByLabelText(/sleep/i)).toBeNull();
});

it("shares the checkup summary, and says when it cannot", async () => {
  const share = jest.spyOn(Share, "share").mockResolvedValueOnce({ action: Share.sharedAction, activityType: undefined });
  await renderApp(<DataScreen />);
  await fireEvent.press(screen.getByRole("button", { name: "Share checkup summary" }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(share.mock.calls[0]?.[0]).toMatchObject({ message: expect.stringContaining("Birth weight: 3.30 kg") });
  share.mockRejectedValueOnce(new Error("no app"));
  await fireEvent.press(screen.getByRole("button", { name: "Share checkup summary" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
});

it("saves the track sleep switch", async () => {
  await renderApp(<SettingsScreen />);
  const [off] = screen.getAllByRole("radio", { name: "Off" });
  if (!off) throw new Error("no switch");
  await fireEvent.press(off);
  await waitFor(async () => expect(await memoryRepository.getSetting("trackSleep")).toBe("off"));
});

describe("tummy time", () => {
  const play = () => seed.tummies(finishedTummy(row("t", yesterday("15:00")), 6));

  it("is in the rhythm, the trends, and the totals", async () => {
    play();
    await renderApp(<DataScreen />);
    expect(screen.getByLabelText("Tummy time: 0m")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Yesterday" }));
    expect(screen.getByText("Feeds 0 · Changes 0 · Asleep 2h · Tummy time 6m")).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: "Tummy" }));
    expect(screen.getByLabelText("Tummy time per day: 6m")).toBeTruthy();
    expect(screen.getByText("of tummy time")).toBeTruthy();
  });

  it("is left out when it is not tracked", async () => {
    play();
    seed.setting("trackTummy", "off");
    await renderApp(<DataScreen />);
    expect(screen.queryAllByText(/tummy/i)).toEqual([]);
    expect(screen.queryByLabelText(/tummy/i)).toBeNull();
  });
});
