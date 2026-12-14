import { test, expect } from "@playwright/test";

test.use({ channel: "chromium", reducedMotion: "reduce" });

test("Menus and touch targets fit desktop, tablet and phone layouts", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const verify = async (screen: string) => {
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [768, 1024],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      const issues = await page.evaluate(() => {
        const items = [
          ...document.querySelectorAll<HTMLElement>(
            ".home,.shade,section,button,input",
          ),
        ];
        return items
          .filter((el) => {
            const rect = el.getBoundingClientRect();
            if (!rect.width) return false;
            const control = el.matches("input,button");
            return (
              rect.left < -1 ||
              rect.right > innerWidth + 1 ||
              (control && (rect.height < 44 || rect.width < 44)) ||
              (!control && el.scrollWidth > el.clientWidth + 1)
            );
          })
          .map(
            (e) => e.getAttribute("aria-label") || e.className || e.innerText,
          );
      });
      expect.soft(issues, screen + " at " + width).toEqual([]);
    }
  };
  await expect(button("Quick Race")).toBeEnabled();
  await verify("Home");
  for (const label of [
    "Controls",
    "Settings",
    "Game Modes",
    "Multiplayer lobby",
  ]) {
    await button(label).click();
    await verify(label);
    await button("Main menu").click();
  }
  await button("Garage").click();
  await expect(page.locator("canvas")).toBeVisible();
  await verify("Garage");
  await button("Next car").click();
  await expect(page.locator(".locked")).toBeVisible();
  await button("Previous car").click();
  await button("Continue").click();
  await expect(button("Play")).toBeEnabled();
});
