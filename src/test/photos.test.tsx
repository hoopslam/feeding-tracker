import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { launchImageLibraryAsync } from "expo-image-picker";

import HomeScreen from "@/app/(tabs)/index";
import PhotosScreen from "@/app/photos";
import { dropPhoto } from "@/data/photoFiles";
import { startSleep } from "@/domain/sleep";
import { resetRepository, seed } from "@/test/memoryRepository";
import { renderApp } from "@/test/renderApp";
import { router } from "@/test/router";

beforeEach(() => {
  resetRepository();
  jest.mocked(dropPhoto).mockClear();
});

/** The photos on screen. The drawn baby is not one. */
const shown = (): string[] => screen.queryAllByTestId("photo").map((photo) => photo.props.source.uri);
const pressFirst = async (name: string) => fireEvent.press((await screen.findAllByRole("button", { name }))[0]!);
const pickNext = (uri: string | null) =>
  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce(
    uri ? { canceled: false, assets: [{ uri, width: 1, height: 1 }] } : { canceled: true, assets: null },
  );

it("draws the baby until there is a photo, and opens the photos from the picture", async () => {
  await renderApp(<HomeScreen />);
  expect(shown()).toEqual([]);
  await pressFirst("Baby photos");
  expect(router.push).toHaveBeenLastCalledWith("/photos");
});

it("shows the sleeping photo while a sleep runs, and the everyday one after", async () => {
  seed.setting("photo:baby:happy", "happy.jpg");
  seed.setting("photo:baby:sleeping", "asleep.jpg");
  seed.setting("homeTab", "sleep");
  seed.sleeps(startSleep({ id: "s", householdId: "house", babyId: "baby", nowIso: new Date(Date.now() - 60_000).toISOString() }));
  await renderApp(<HomeScreen />);
  await waitFor(() => expect(shown()).toEqual(["file:///photos/asleep.jpg"]));
  await pressFirst("Stop");
  await waitFor(() => expect(shown()).toEqual(["file:///photos/happy.jpg"]));
});

it("picks, replaces, and removes a photo, and deletes the old file", async () => {
  await renderApp(<PhotosScreen />);
  pickNext(null);
  await pressFirst("Choose photo");
  expect(shown()).toEqual([]);

  pickNext("one.jpg");
  await pressFirst("Choose photo");
  await waitFor(() => expect(shown()).toEqual(Array(3).fill("file:///photos/one.jpg")));
  expect(dropPhoto).not.toHaveBeenCalled();

  pickNext("two.jpg");
  await pressFirst("Change photo");
  await waitFor(() => expect(shown()).toEqual(Array(3).fill("file:///photos/two.jpg")));
  expect(dropPhoto).toHaveBeenLastCalledWith("one.jpg");

  await pressFirst("Remove");
  await waitFor(() => expect(shown()).toEqual([]));
  expect(dropPhoto).toHaveBeenLastCalledWith("two.jpg");
});
