import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? "Baby Feed Tracker",
  slug: config.slug ?? "feeding-tracker",
  extra: {
    ...config.extra,
    googleWebClientId:
      process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
      "289670250555-da7sl9j9v5q0glrfctbn9ronl7nf742j.apps.googleusercontent.com",
  },
});
