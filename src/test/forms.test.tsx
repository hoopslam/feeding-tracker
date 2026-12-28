import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";

import JoinScreen from "@/app/join";
import { acceptInviteCode } from "@/sync/engine";
import { failNextWrite, resetRepository, saved } from "@/test/memoryRepository";
import { renderApp } from "@/test/renderApp";
import { router } from "@/test/router";
import { MeasureForm } from "@/ui/MeasureForm";
import { WEIGHT } from "@/ui/measureKinds";

beforeEach(() => {
  resetRepository();
  jest.clearAllMocks();
  router.params = {};
});

it("saves one weight when Save is tapped twice", async () => {
  await renderApp(<MeasureForm kind={WEIGHT} row={null} />);
  await fireEvent.changeText(screen.getByLabelText("Weight (kg)"), "4.2");
  const save = screen.getByRole("button", { name: "Save" });
  await act(async () => {
    void fireEvent.press(save);
    void fireEvent.press(save);
  });
  await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
  expect(saved.weights()).toMatchObject([{ weightG: 4200 }]);
});

it("keeps what was typed when a save fails", async () => {
  await renderApp(<MeasureForm kind={WEIGHT} row={null} />);
  await fireEvent.changeText(screen.getByLabelText("Weight (kg)"), "4.2");
  failNextWrite();
  await fireEvent.press(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByLabelText("Weight (kg)").props.value).toBe("4.2");
  expect(router.back).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(saved.weights()).toHaveLength(1));
});

it("fills in an invite code and joins only on a tap", async () => {
  router.params = { code: "ABCD2345" };
  await renderApp(<JoinScreen />);
  expect(screen.getByLabelText("Invite code").props.value).toBe("ABCD2345");
  expect(screen.getByText("Joining switches this phone to their log")).toBeTruthy();
  expect(acceptInviteCode).not.toHaveBeenCalled();

  await fireEvent.press(await screen.findByRole("button", { name: "Join" }));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
  expect(acceptInviteCode).toHaveBeenCalledWith("ABCD2345");
});
