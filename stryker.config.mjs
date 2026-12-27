/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: "npm",
  testRunner: "vitest",
  vitest: {
    configFile: "vite.config.ts",
    related: true,
  },
  coverageAnalysis: "perTest",
  concurrency: 4,
  plugins: [
    "@stryker-mutator/vitest-runner",
    "./src/contracts/stryker-jsx-ignorer.mjs",
  ],
  ignorers: ["jsx-ui-attributes"],
  mutate: [
    "src/pages/IdentitiesPage.tsx",
    "src/pages/SmithsPage.tsx",
    "src/pages/WorkbenchPage.tsx",
    "src/features/identities/CreateIdentityModal.tsx",
    "src/features/identities/EditRolesModal.tsx",
    "src/features/identities/DeactivateIdentityModal.tsx",
    "src/features/smiths/SmithDetailModal.tsx",
    "src/features/smiths/SmithProfileForm.tsx",
    "src/features/smiths/SmithAvailabilityPanel.tsx",
  ],
  reporters: ["html", "json", "clear-text", "progress"],
  jsonReporter: {
    fileName: "reports/mutation/mutation.json",
  },
  incrementalFile: "reports/mutation/mutation.json",
  htmlReporter: {
    fileName: "reports/mutation/index.html",
  },
  thresholds: {
    high: 90,
    low: 85,
    break: 85,
  },
};
