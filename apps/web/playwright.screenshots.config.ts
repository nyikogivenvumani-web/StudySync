import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Regenerates the README screenshots in docs/screenshots:
//   npm run screenshots --workspace @studysync/web
export default defineConfig({
  ...base,
  testMatch: /.*\.shots\.ts$/,
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  projects: [{ name: "screenshots", use: { browserName: "chromium" } }],
});
