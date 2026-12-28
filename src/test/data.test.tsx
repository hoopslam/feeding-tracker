import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Share } from "react-native";

import DataScreen from "@/app/(tabs)/growth";
import SettingsScreen from "@/app/(tabs)/settings";
import { addDays, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { createDiaper } from "@/domain/diapers";
import { startSleep } from "@/domain/sleep";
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
  expect(headers()).toEqual(["Data", "7 day average", "Today so far", "Weight", "Height", "24 hours", "Bottle", "Sleep", "Changes"]);
  expect(screen.getByLabelText("Longest sleep: 2h")).toBeTruthy();
  expect(screen.getByLabelText("Sleep per day: Not enough sleep logged")).toBeTruthy();
  expect(screen.getByLabelText("Dirty: 1")).toBeTruthy();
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
