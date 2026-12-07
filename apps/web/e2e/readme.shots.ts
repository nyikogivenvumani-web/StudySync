import { expect, test, type Page } from "@playwright/test";
import { API_URL } from "./env";
import { ADMIN, logIn, mockBackend, STUDENT } from "./mockBackend";

// Captures the README screenshots from the production build with demo data.
const OUT = "../../docs/screenshots";
const DESKTOP = { width: 1440, height: 900 };

async function shot(page: Page, name: string) {
  // Let fonts, icons and polled data settle before capturing.
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

async function nav(page: Page, link: string) {
  await page.getByRole("navigation", { name: "Workspace navigation" }).first()
    .getByRole("link", { name: link }).click();
}

test.use({ viewport: DESKTOP, colorScheme: "light" });

test("log-in", async ({ page }) => {
  await mockBackend(page);
  await page.goto("/");
  await expect(page.getByLabel("Email address")).toBeVisible();
  await shot(page, "login");
});

test("student screens", async ({ page }) => {
  await mockBackend(page);
  await logIn(page, STUDENT);

  await expect(page.getByText("Pointers revision")).toBeVisible();
  await shot(page, "discover");

  // No video provider in the demo: leave the token request pending so the
  // panel shows its normal "Connecting" state instead of an error.
  await page.route(`${API_URL}/api/rooms/*/video-token`, () => {});
  await page.getByRole("button", { name: "Join room" }).click();
  await expect(page.getByText("Finish past-paper question 3")).toBeVisible();
  await shot(page, "study-room");

  await nav(page, "Group Forum");
  await expect(page.getByText("Assignment 2 is due on Friday.")).toBeVisible();
  await shot(page, "forum");

  await nav(page, "Profile");
  await expect(page.getByRole("heading", { name: "Student module profile" })).toBeVisible();
  await shot(page, "profile");
});

test("admin catalogue", async ({ page }) => {
  await mockBackend(page);
  await logIn(page, ADMIN, "Admin");
  await expect(page.getByRole("heading", { name: "Module catalogue & room governance" })).toBeVisible();
  await shot(page, "admin-catalogue");
});

test("mobile discover", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await mockBackend(page);
  await logIn(page, STUDENT);
  await expect(page.getByText("Pointers revision")).toBeVisible();
  await shot(page, "discover-mobile");
  await context.close();
});
