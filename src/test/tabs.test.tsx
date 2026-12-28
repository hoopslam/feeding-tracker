import { render } from "@testing-library/react-native";
import { Platform } from "react-native";

import TabLayout from "@/app/(tabs)/_layout";
import { SettingsProvider } from "@/state/settings";
import { resetRepository } from "@/test/memoryRepository";

let mockTabButton: unknown;

jest.mock("expo-router/js-tabs", () => {
  const Tabs = ({ screenOptions }: { screenOptions: { tabBarButton?: unknown } }) => {
    mockTabButton = screenOptions.tabBarButton;
    return null;
  };
  Tabs.Screen = function Screen() {
    return null;
  };
  return { Tabs };
});

jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));

const os = Platform.OS;
beforeEach(() => resetRepository());
afterEach(() => {
  Platform.OS = os;
});

const show = () =>
  render(
    <SettingsProvider>
      <TabLayout />
    </SettingsProvider>,
  );

// On web a tab is a link. Only the navigator's own button stops the browser from loading the page again.
it("leaves tab presses to the navigator on web", async () => {
  Platform.OS = "web";
  await show();
  expect(mockTabButton).toBeUndefined();
});

it("keeps the button without a ripple on a phone", async () => {
  Platform.OS = "android";
  await show();
  expect(mockTabButton).toBeDefined();
});
