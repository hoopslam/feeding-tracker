import { act, fireEvent, screen } from "@testing-library/react-native";

import CareScreen from "@/app/(tabs)/care";
import { AUDIO } from "@/soothe/sounds";
import { resetRepository } from "@/test/memoryRepository";
import { renderApp } from "@/test/renderApp";

/** Stands in for the native player, which reports its own state back. */
const mockPlayer = {
  playing: false,
  loop: false,
  listener: () => {},
  play: jest.fn(() => setPlaying(true)),
  pause: jest.fn(() => setPlaying(false)),
  replace: jest.fn(),
  seekTo: jest.fn(async () => undefined),
  setActiveForLockScreen: jest.fn(),
  clearLockScreenControls: jest.fn(),
};

function setPlaying(playing: boolean): void {
  mockPlayer.playing = playing;
  mockPlayer.listener();
}

jest.mock("expo-audio", () => {
  const { useSyncExternalStore } = jest.requireActual("react");
  return {
    setAudioModeAsync: async () => undefined,
    useAudioPlayer: () => mockPlayer,
    useAudioPlayerStatus: () => ({
      playing: useSyncExternalStore(
        (listener: () => void) => {
          mockPlayer.listener = listener;
          return () => undefined;
        },
        () => mockPlayer.playing,
      ),
    }),
  };
});

beforeEach(() => {
  resetRepository();
  jest.clearAllMocks();
  mockPlayer.playing = false;
});

const tile = (name: string) => screen.getByRole("button", { name });
const tap = (name: string) => fireEvent.press(tile(name));
const highlighted = (name: string) => tile(name).props.accessibilityState.selected;

it("starts a sound with one tap and stops it with another", async () => {
  await renderApp(<CareScreen />);
  expect(highlighted("Heartbeat")).toBe(false);
  await tap("Birds");
  expect(mockPlayer.replace).toHaveBeenLastCalledWith(AUDIO.birds);
  expect(mockPlayer.playing).toBe(true);
  expect(highlighted("Birds")).toBe(true);

  await tap("Birds");
  expect(mockPlayer.playing).toBe(false);
  expect(highlighted("Birds")).toBe(false);
  expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);
  expect(mockPlayer.clearLockScreenControls).toHaveBeenCalled();
});

it("switches to another sound without stopping", async () => {
  await renderApp(<CareScreen />);
  await tap("Rain");
  await tap("Shush");
  expect(mockPlayer.replace).toHaveBeenLastCalledWith(AUDIO.shhh);
  expect(mockPlayer.pause).not.toHaveBeenCalled();
  expect([highlighted("Rain"), highlighted("Shush")]).toEqual([false, true]);
});

it("plays the last sound again after Stop", async () => {
  await renderApp(<CareScreen />);
  await tap("Rain");
  await tap("Stop");
  mockPlayer.replace.mockClear();
  await tap("Play");
  expect(highlighted("Rain")).toBe(true);
  expect(mockPlayer.replace).not.toHaveBeenCalled();
});

it("shows the stopped state after a pause from the lock screen", async () => {
  await renderApp(<CareScreen />);
  await tap("Rain");
  await act(async () => setPlaying(false));
  expect(highlighted("Rain")).toBe(false);
  expect(tile("Play")).toBeTruthy();
});
