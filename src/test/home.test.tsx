import { act, fireEvent, screen } from "@testing-library/react-native";

import HomeScreen from "@/app/(tabs)/index";
import { failNextWrite, resetRepository, saved } from "@/test/memoryRepository";
import { renderApp } from "@/test/renderApp";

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
