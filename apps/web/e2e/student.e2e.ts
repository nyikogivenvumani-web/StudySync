import { expect, test } from "@playwright/test";
import { logIn, mockBackend, STUDENT } from "./mockBackend";

test.beforeEach(async ({ page }) => {
  await mockBackend(page);
  await logIn(page, STUDENT);
  await expect(page).toHaveURL("/discover");
});

test("Discover shows only rooms for the student's modules", async ({ page }) => {
  // The student studies COS1511, not MAT2611.
  await expect(page.getByText("Pointers revision")).toBeVisible();
  await expect(page.getByText("Eigenvalues drill")).toHaveCount(0);
  await expect(page.getByText("Loops recap")).toBeVisible();
});

test("a student can join an open study room", async ({ page }) => {
  await page.getByRole("button", { name: "Join room" }).click();

  await expect(page).toHaveURL("/room/room-cos-1");
  await expect(page.getByRole("heading", { name: "Silent study room" })).toBeVisible();
});

test("a student can publish a notice in the module forum", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace navigation" }).first()
    .getByRole("link", { name: "Group Forum" }).click();
  await expect(page).toHaveURL("/forum");
  await expect(page.getByText("Assignment 2 is due on Friday.")).toBeVisible();

  await page.getByLabel("New post text").fill("Study group at the library, 14:00.");
  await page.getByRole("button", { name: "Publish notice" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Posted." })).toBeVisible();
  const posts = page.getByRole("region", { name: "Module forum posts" });
  await expect(posts.getByText("Study group at the library, 14:00.")).toBeVisible();
  await expect(posts.getByText(`${STUDENT.fullName} (You)`)).toBeVisible();
});

test("a student cannot open the admin console", async ({ page }) => {
  await expect(page.getByRole("link", { name: "Admin Console" })).toHaveCount(0);

  await page.goto("/admin");

  await expect(page.getByRole("heading", { name: "You don't have permission to access this page." })).toBeVisible();
});

test("a student who picks Admin at log-in stays a student", async ({ page }) => {
  await page.getByRole("button", { name: "Sign out" }).click();
  await logIn(page, STUDENT, "Admin");

  await expect(page).toHaveURL("/discover");
  await expect(page.getByText("This account doesn't have admin access.")).toBeVisible();
});
