/** Stands in for expo-router. Tests read where a screen tried to go. */
export const router = {
  params: {} as Record<string, string>,
  back: jest.fn(),
  canGoBack: () => true,
  navigate: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
};
