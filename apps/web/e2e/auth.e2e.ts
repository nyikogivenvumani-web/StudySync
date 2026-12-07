import { expect, test } from "@playwright/test";
import { logIn, mockBackend, STUDENT } from "./mockBackend";

test.beforeEach(async ({ page }) => {
  await mockBackend(page);
});

test("a signed-out visitor is sent to the log-in page", async ({ page }) => {
  await page.goto("/discover");

  await expect(page).toHaveURL("/");
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("a wrong password shows an error and keeps the user signed out", async ({ page }) => {
  await logIn(page, { email: STUDENT.email, password: "wrong-password" });

  await expect(page.getByRole("alert")).toContainText("Invalid login credentials");
  await expect(page).toHaveURL("/");
});

test("a student can log in and sign out again", async ({ page }) => {
  await logIn(page, STUDENT);

  await expect(page).toHaveURL("/discover");
  await expect(page.getByRole("heading", { name: "Study room discovery" })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByLabel("Email address")).toBeVisible();
});
