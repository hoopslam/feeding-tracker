// Its own mock starts the native module, which Jest does not have. Animations rest at their first value here.
jest.mock("react-native-reanimated", () => {
  const { useRef } = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: { View },
    cancelAnimation: jest.fn(),
    Easing: { inOut: (easing: unknown) => easing, linear: null, sin: null },
    interpolate: (_value: number, _input: number[], output: number[]) => output[0],
    useAnimatedStyle: (style: () => object) => style(),
    useSharedValue: (first: number) => useRef({ get: () => first, set: () => undefined }).current,
    withRepeat: (animation: unknown) => animation,
    withTiming: (to: number) => to,
  };
});
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("@/data/photoFiles", () => ({
  keepPhoto: async (asset: { uri: string }) => asset.uri,
  photoUri: (saved: string) => `file:///photos/${saved}`,
  dropPhoto: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("@/ui/haptics", () => ({ tapHaptic: jest.fn() }));
jest.mock("@/sync/google", () => ({ signInWithGoogle: jest.fn(), signOutGoogle: jest.fn() }));
jest.mock("@/sync/auth", () => ({
  completeAuthFromUrl: jest.fn(),
  sendEmailCode: jest.fn(),
  signOutAccount: jest.fn(),
  verifyEmailCode: jest.fn(),
}));
jest.mock("@/sync/engine", () => jest.requireActual("@/test/syncEngine"));
jest.mock("@/data/id", () => {
  let next = 0;
  return { createId: () => `id-${(next += 1)}` };
});
jest.mock("@/data/sqliteRepository", () => {
  const { memoryRepository } = jest.requireActual("@/test/memoryRepository");
  return { getRepository: async () => memoryRepository };
});
jest.mock("expo-router", () => {
  const { router } = jest.requireActual("@/test/router");
  return { useRouter: () => router, useLocalSearchParams: () => router.params, usePathname: () => "/", useIsFocused: () => true };
});

// React Native compiles each of these when it is first used. Without a cache that takes seconds,
// and it would count against the time limit of whichever test comes first.
const native = jest.requireActual("react-native");
for (const part of ["ActivityIndicator", "Animated", "FlatList", "Image", "Pressable", "ScrollView", "Text", "TextInput", "View"]) {
  void native[part];
}
