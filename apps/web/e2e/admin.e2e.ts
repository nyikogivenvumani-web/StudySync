import { expect, test } from "@playwright/test";
import { ADMIN, logIn, mockBackend } from "./mockBackend";

test("an admin logs in to the module catalogue", async ({ page }) => {
  await mockBackend(page);
  await logIn(page, ADMIN, "Admin");

  await expect(page).toHaveURL("/admin");
  await expect(page.getByRole("heading", { name: "Module catalogue & room governance" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Admin Console" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Modules" })).toBeVisible();
});
