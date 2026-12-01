import { expect, type Page, test } from "@playwright/test";
import { authFile } from "./support/auth";
import { userClient } from "./support/db";
import { hold } from "./support/gestures";
import { clearDay, seedFood, unique } from "./support/seed";

// Pick several Foods at once (spec 228), behind Toggle feature-227. liv is the seeded Owner, who
// may switch a Toggle in Testing for themselves.
test.describe.configure({ mode: "serial" });
test.use({ storageState: authFile("liv") });

const DAY = "2001-07-01";

async function setToggle(on: boolean) {
  const liv = await userClient("liv");
  const { error } = await liv
    .from("toggle_overrides")
    .upsert(
      { toggle_key: "feature-227", enabled: on },
      { onConflict: "toggle_key,user_id" },
    );
  if (error) throw error;
}

const picker = (page: Page) =>
  page.getByRole("dialog", { name: "Add to your day" });
const entries = (page: Page) =>
  page.getByRole("list", { name: "Entries" }).getByRole("listitem");
const total = (page: Page) => page.getByRole("region", { name: "Daily total" });
const food = (page: Page, name: string) =>
  picker(page)
    .getByRole("list", { name: "Your foods" })
    .getByRole("button", { name: new RegExp(name) });

const saved = (page: Page, method: "POST" | "DELETE") =>
  page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      response.url().includes("/rest/v1/entries"),
  );

async function arrange() {
  const liv = await userClient("liv");
  await clearDay(liv, DAY);
  const names = ["Apple", "Bread", "Cheese"].map((n) => unique(n));
  for (const name of names) {
    await seedFood(liv, { name, portion: "1 piece", calories: 100 });
  }
  return names;
}

test.beforeEach(async () => {
  await setToggle(true);
});

test.afterAll(async () => {
  await setToggle(false);
});

test("hold a Food, tap two more, add all three, then Undo (US1.1, US1.3, US1.4, US1.6, US1.7)", async ({
  page,
}) => {
  const names = await arrange();
  await page.goto(`/?day=${DAY}`);
  await page.getByRole("button", { name: "Add", exact: true }).click();

  // Let the sheet finish sliding up, and bring the row into view, before holding it:
  // hold() presses where the row is at that moment.
  await food(page, names[0]).click({ trial: true });
  await food(page, names[0]).scrollIntoViewIfNeeded();
  await hold(page, food(page, names[0]));
  await expect(food(page, names[0])).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Add 1½" })).toHaveCount(0);
  await food(page, names[1]).click();
  await food(page, names[2]).click();
  const add = picker(page).getByRole("button", { name: "Add 3 foods" });
  expect((await add.boundingBox())?.height).toBeGreaterThanOrEqual(44);

  const posted = saved(page, "POST");
  await add.click();
  await posted;

  await expect(picker(page)).toHaveCount(0);
  await expect(entries(page)).toHaveCount(3);
  // The last picked is at the top.
  await expect(entries(page).first()).toContainText(names[2]);
  await expect(total(page)).toContainText("300");
  await expect(page.getByText("Added 3 foods")).toBeVisible();

  const deleted = saved(page, "DELETE");
  await page.getByRole("button", { name: "Undo" }).click();
  await deleted;
  await expect(entries(page)).toHaveCount(0);
  await expect(total(page)).toContainText("0");
});

test("set one picked Food to 2 Portions, add, see 2 × and 1 × Entries (US2.1, US2.2)", async ({
  page,
}) => {
  const names = await arrange();
  await page.goto(`/?day=${DAY}`);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const select = picker(page).getByRole("button", {
    name: "Select",
    exact: true,
  });
  await select.click();
  await food(page, names[0]).click();
  await food(page, names[1]).click();

  const stepper = picker(page).getByRole("group", {
    name: `Quantity of ${names[1]}`,
  });
  const more = stepper.getByRole("button", { name: "More" });
  expect((await more.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await more.click();
  await more.click();
  await expect(stepper).toContainText("2 portions");

  const posted = saved(page, "POST");
  await picker(page).getByRole("button", { name: "Add 2 foods" }).click();
  await posted;

  await expect(entries(page)).toHaveCount(2);
  // The last picked is at the top.
  await expect(entries(page).first()).toContainText(names[1]);
  await expect(entries(page).first()).toContainText("2 × 1 piece");
  await expect(entries(page).last()).toContainText("1 × 1 piece");
  await expect(total(page)).toContainText("300");
});

test("Android back leaves selection with the picker open, and still works after Add (US1.2, US1.9)", async ({
  page,
}) => {
  const names = await arrange();
  await page.goto("/");
  await page.goto(`/?day=${DAY}`);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const select = picker(page).getByRole("button", {
    name: "Select",
    exact: true,
  });
  expect((await select.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await select.click();
  await food(page, names[0]).click();
  await expect(
    picker(page).getByRole("button", { name: "Add 1 food" }),
  ).toBeVisible();

  await page.goBack();

  await expect(picker(page)).toBeVisible();
  await expect(select).toBeVisible();
  await expect(page).toHaveURL(`/?day=${DAY}`);

  await select.click();
  await food(page, names[1]).click();
  const posted = saved(page, "POST");
  await picker(page).getByRole("button", { name: "Add 1 food" }).click();
  await posted;
  await expect(entries(page)).toHaveCount(1);

  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("with the Toggle off the picker is as today (US1.10)", async ({
  page,
}) => {
  const names = await arrange();
  await setToggle(false);
  await page.goto(`/?day=${DAY}`);
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await expect(food(page, names[0])).toBeVisible();
  await expect(
    picker(page).getByRole("button", { name: "Select", exact: true }),
  ).toHaveCount(0);
  await food(page, names[0]).click();
  await expect(page.getByRole("button", { name: "Add 1½" })).toBeVisible();
});
