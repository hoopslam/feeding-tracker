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
  return { useRouter: () => router, useLocalSearchParams: () => router.params, usePathname: () => "/" };
});
