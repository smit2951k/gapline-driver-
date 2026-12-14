import { test, expect } from "@playwright/test";
import { tracks, regions, courseIds } from "../src/tracks.ts";
test.use({ channel: "chromium" });
test("Each landscape opens from the catalog and renders", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  for (let i = 0; i < regions.length; i++) {
    const id = courseIds.find((t) => tracks[t].region === i)!;
    await button("Game Modes").click();
    await button("All 72 tracks").click();
    if (i > 0) await button("Next region").click();
    await expect(page.locator(".region span")).toContainText(regions[i][0]);
    await button(tracks[id].name).click();
    await button("Play").click();
    await expect(page.getByText("Loading " + tracks[id].name)).toBeHidden({
      timeout: 25000,
    });
    await expect(page.getByRole("progressbar")).toHaveAttribute(
      "aria-valuemax",
      String(tracks[id].length),
    );
    await expect(page.locator("canvas")).toBeVisible();
    await page.screenshot({ path: info.outputPath("region" + i + ".jpg") });
    await button("Pause").click();
    await button("Main menu").click();
  }
  expect(errors).toEqual([]);
});
test("WebGL context loss offers a path back to play", async ({ page }) => {
  await page.goto("/");
  const play = page.getByRole("button", { name: "Quick Race", exact: true });
  await play.click();
  await expect(page.locator(".count")).toHaveText("3", { timeout: 20000 });
  await page.locator("canvas").evaluate((canvas) => {
    const gl = (canvas as HTMLCanvasElement).getContext("webgl2")!;
    gl.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(
    page.getByRole("heading", { name: "3D unavailable" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Main menu" }).click();
  await play.click();
  await expect(page.locator(".count")).toHaveText("3", { timeout: 20000 });
});
