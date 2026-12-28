/** Component tests. The pure rules in *.test.ts run in Vitest. */
module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/src/**/*.test.tsx"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    // Its default entry is an .mjs file, which jest-expo does not transform.
    "^lucide-react-native$": "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
  },
  setupFiles: ["<rootDir>/src/test/setup.ts"],
};
