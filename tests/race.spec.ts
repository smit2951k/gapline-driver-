import { test, expect } from "@playwright/test";
import { Race, controls, ghostFrame } from "../src/sim.ts";
// Target lateral positions at distance markers. This replay uses only left/right.
const route = [
  [228, 5],
  [790, 3.5],
  [1032, 4.5],
  [1066, 3.5],
  [1523, 4.5],
  [1613, 5],
  [1647, 4.5],
  [1720, 3.5],
  [1889, 4.5],
  [1968, 5],
  [2149, 2],
  [2245, -2],
  [2312, -4.5],
  [2549, -2],
  [2645, 0.5],
  [2730, -2],
  [2837, -4.5],
];
const bayRoute = [
  [183.21, 4.5],
  [513.53, 3.5],
  [682.7, 4.5],
  [767.28, 3.5],
  [1049.23, -0.5],
  [1077.43, -1],
  [1302.99, 0.5],
  [1556.74, -1],
  [1613.13, 0.5],
  [1979.67, 1],
  [2007.86, 4.5],
  [2092.45, 3.5],
  [2261.62, 2],
  [2289.81, -1],
  [2402.59, 0.5],
  [2430.79, 1],
  [2712.74, -1],
  [2825.52, -3.5],
  [2853.71, -5],
  [2881.91, -4.5],
  [2910.1, -3],
  [2938.3, -1],
  [2966.49, 1],
  [3107.47, -0.5],
  [3135.66, -3.5],
  [3163.86, -5],
  [3248.44, -3.5],
  [3417.61, 0.5],
  [3445.81, 1],
  [3474, -0.5],
];
async function replay(
  page: import("@playwright/test").Page,
  waypoints = route,
) {
  // Advance the real fixed-step loop in batches, feeding steering inputs only.
  return page.evaluate(async (route) => {
    const url = performance
      .getEntriesByType("resource")
      .find((e) => e.name.includes("/src/store.ts"))!.name;
    const { useGame } = await import(url);
    const r = useGame.getState().race;
    for (let i = 0; i < 9000 && ["count", "running"].includes(r.status); i++) {
      const target = route.findLast(([d]) => r.d >= d)?.[1] ?? 2;
      const delta = target - r.x - r.vx * 0.092;
      r.tick({
        left: delta < -0.045,
        right: delta > 0.045,
        boost: false,
        brake: false,
      });
    }
    return { near: r.near, d: r.d, score: r.score, splits: r.checkpoints };
  }, waypoints);
}
test("Fixed traffic, pass once, brakes, finish and endless", () => {
  const a = new Race(),
    b = new Race();
  for (let i = 0; i < 1500; i++) {
    a.tick(controls);
    b.tick(controls);
  }
  expect(a).toEqual(b);
  expect(a.status).toBe("crash");
  expect(a.passes).toBe(2);
  expect(a.score).toBe(389);
  const r = new Race("Endless Highway");
  for (let i = 0; i < 7240; i++) {
    const target = route.findLast(([d]) => r.d >= d)?.[1] ?? 2;
    const delta = target - r.x - r.vx * 0.092;
    r.tick({ ...controls, left: delta < -0.045, right: delta > 0.045 });
  }
  expect(r.d).toBeGreaterThan(3000);
  expect(r.status).toBe("running");
  expect(r.near).toBeGreaterThan(5);
  expect(r.bestCombo).toBeGreaterThan(1);
  const v = r.v;
  for (let i = 0; i < 60; i++) r.tick({ ...controls, brake: true });
  expect(r.v).toBeLessThan(v);
});
test("One bonus per car even if the player slows and re-passes", () => {
  const r = new Race();
  r.status = "running";
  const t = r.traffic[0];
  r.x = t.x + 2.5;
  r.v = 40;
  r.d = t.d;
  r.tick(controls);
  r.d = t.d + 6;
  r.tick(controls);
  expect(r.near).toBe(1);
  expect(r.bonus).toBe(250);
  r.d = t.d;
  r.tick(controls);
  r.d = t.d + 6;
  r.tick(controls);
  expect(r.passes).toBe(1);
  expect(r.bonus).toBe(250);
});
test("Keyboard, crash, restart, steering through 3km, persistence", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Quick Race").click();
  await expect(page.getByText("Loading Highway Valley")).toBeHidden({
    timeout: 30000,
  });
  await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("c");
  await expect(page.locator(".dash")).toBeVisible();
  await page.keyboard.press("Escape");
  await button("Settings").click();
  const volume = page.getByRole("slider", { name: "Master volume" });
  await volume.fill("23");
  await expect(volume).toHaveValue("23");
  await button("Reset defaults").click();
  await expect(volume).toHaveValue("100");
  await button("Camera Chase").click();
  await button("Paused").click();
  await button("Resume").click();
  await expect(page.getByText("Crashed")).toBeVisible({ timeout: 45000 });
  await expect(page.getByText("389", { exact: true })).toBeVisible();
  await button("Retry").click();
  await page.keyboard.press("c");
  await expect(page.locator(".speed")).toBeVisible();
  const run = await replay(page);
  expect(run.d).toBe(3000);
  expect(run.near).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { name: "Finish!" })).toBeVisible();
  const xp = () =>
    page.evaluate(
      async () =>
        (
          await import(
            performance
              .getEntriesByType("resource")
              .find((e) => e.name.includes("/src/store.ts"))!.name
          )
        ).useGame.getState().save.xp,
    );
  const earned = await xp();
  await button("Replay").click();
  await expect(button("Exit replay")).toBeVisible();
  expect(await replay(page, [])).toEqual(run);
  await expect(page.getByRole("heading", { name: "Finish!" })).toBeVisible();
  expect(await xp()).toBe(earned);
  await button("Next race").click();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuemax",
    "3600",
  );
  await expect(button("Pause")).toBeVisible();
  await button("Pause").click();
  await button("Main menu").click();
  await page.reload();
  await button("Game Modes").click();
  await button("Highway Valley").click();
  await button("Main menu").click();
  await expect(
    page.getByText(run.score.toLocaleString("en-US"), { exact: true }),
  ).toBeVisible();
  await button("Garage").click();
  await button("Next car").click();
  await button("Red").click();
  await button("Select car").click();
  await button("Main menu").click();
  await button("Settings").click();
  await page.getByRole("button", { name: "Graphics Auto" }).click();
  await button("Main menu").click();
  await button("Game Modes").click();
  await page.getByRole("button", { name: /Endless Highway/ }).click();
  await button("Play").click();
  await expect(page.getByText("Distance", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test("Phone touch steering and view", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await page.goto("http://localhost:5173");
  await page.getByRole("button", { name: "Quick Race" }).tap();
  await expect(page.getByText("Loading Highway Valley")).toBeHidden({
    timeout: 30000,
  });
  await page.getByLabel("Switch camera").tap();
  await expect(page.locator(".dash")).toBeVisible();
  const key = page.getByLabel("left", { exact: true });
  const rect = (await key.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: rect.x + 15, y: rect.y + 15 }],
  });
  const steer = () =>
    page.evaluate(async () => {
      const url = performance
        .getEntriesByType("resource")
        .find((e) => e.name.includes("/src/sim.ts"))!.name;
      return (await import(url)).controls.left;
    });
  await expect.poll(steer).toBe(true);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect.poll(steer).toBe(false);
  await page.getByLabel("Pause").tap();
  await expect(page.getByText("Paused")).toBeVisible();
  await page.close();
});
test("Time Trial keeps all six splits separately and restores them", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const trial = async () => {
    await btn("Game Modes").click();
    await page.getByRole("button", { name: /Time Trial/ }).click();
  };
  await trial();
  await btn("Play").click();
  await expect(page.getByText("Loading Highway Valley")).toBeHidden({
    timeout: 30000,
  });
  const run = await replay(page);
  expect(run.splits.length).toBe(6);
  await expect(page.getByText(/New best time/)).toBeVisible();
  await page.reload();
  await trial();
  await expect(page.getByText("00:57.10")).toBeVisible();
  await btn("Play").click();
  await expect(page.getByText("Loading Highway Valley")).toBeHidden({
    timeout: 30000,
  });
  expect((await replay(page)).splits).toEqual(run.splits);
  await expect(page.getByText("0.00 s", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(btn("Quick Race")).toBeVisible();
  await page.reload();
  await expect(page.locator("footer strong")).toHaveText("0");
});
test("Old garage paint migrates to the original nine cars, each selectable with earnings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Garage" })).toBeEnabled();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("gapline");
        req.onsuccess = () => {
          const tx = req.result.transaction("profiles", "readwrite");
          tx.objectStore("profiles").put(
            {
              colors: [4, 3, 2, 1, 0, 6, 5],
              xp: 97000,
              car: 0,
              best: 12345,
              trial: [11, 21, 31, 41, 51, 61],
            },
            "driver",
          );
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Garage").click();
  await expect(btn("Green")).toHaveAttribute("aria-pressed", "true");
  for (let n = 2; n <= 9; n++) {
    await btn("Next car").click();
    await expect(
      page.getByText("Car " + n + " / 10", { exact: false }),
    ).toBeVisible();
    await btn("Select car").click();
  }
  await btn("Orange").click();
  await page.reload();
  await expect(page.locator("footer strong")).toHaveText("12,345");
  await btn("Game Modes").click();
  await page.getByRole("button", { name: /Time Trial/ }).click();
  await expect(page.getByText("01:01.00")).toBeVisible();
  await expect(page.getByText("Beat your time to record")).toBeVisible();
  await page.getByRole("button", { name: /Quick Race/ }).click();
  await btn("Main menu").click();
  await btn("Garage").click();
  await expect(page.getByRole("heading", { name: "Solstice Z" })).toBeVisible();
  await expect(btn("Orange")).toHaveAttribute("aria-pressed", "true");
  await btn("Main menu").click();
  await btn("Quick Race").click();
  await expect(page.getByText("Loading Highway Valley")).toBeHidden({
    timeout: 30000,
  });
  await expect(page.locator("canvas")).toBeVisible();
});
test("Gamepad menu, analog steering, camera, mouse and disconnect", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pad = {
      mapping: "standard",
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Quick Race" })).toBeEnabled();
  const press = async (i: number) =>
    page.evaluate(async (i) => {
      const btn = navigator.getGamepads()[0]!.buttons[i] as {
        pressed: boolean;
      };
      btn.pressed = true;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      btn.pressed = false;
      await new Promise(requestAnimationFrame);
    }, i);
  const state = async () =>
    page.evaluate(async () => {
      const load = (name: string) =>
        import(
          performance
            .getEntriesByType("resource")
            .find((e) => e.name.includes("/src/" + name + ".ts"))!.name
        );
      const { useGame } = await load("store");
      const { driveInput } = await load("input");
      const r = useGame.getState().race;
      return { ...driveInput(r), x: r.x };
    });
  await press(0);
  await expect(page.getByText("Loading Highway Valley")).toBeHidden({
    timeout: 30000,
  });
  await press(2);
  await expect(page.locator(".dash")).toBeVisible();
  await press(9);
  await expect(page.getByText("Paused")).toBeVisible();
  await press(9);
  await page.evaluate(() => {
    const p = navigator.getGamepads()[0]!;
    (p.axes as number[])[0] = 0.56;
    Object.assign(p.buttons[7], { value: 1 });
  });
  await expect.poll(async () => (await state()).axis).toBeCloseTo(0.5);
  expect((await state()).boost).toBe(true);
  await expect
    .poll(async () => (await state()).x, { timeout: 15000 })
    .toBeGreaterThan(2.1);
  await page.evaluate(() => {
    const pad = navigator.getGamepads()[0]!;
    (pad.axes as number[])[0] = 0;
    Object.assign(pad.buttons[7], { value: 0 });
  });
  // Give mouse input a fresh countdown even on slow software renderers.
  await press(3);
  await expect(page.locator(".count")).toHaveText("3");
  await page.mouse.move(450, 280);
  await page.mouse.down();
  await page.mouse.move(230, 280);
  await expect.poll(async () => (await state()).axis).toBeLessThan(0);
  await page.mouse.up();
  await page.mouse.down({ button: "right" });
  expect((await state()).brake).toBe(true);
  await page.mouse.up({ button: "right" });
  expect((await state()).brake).toBe(false);
  await page.evaluate(() =>
    Object.assign(navigator.getGamepads()[0]!, { connected: false }),
  );
  await expect(page.getByText("Paused")).toBeVisible();
});
test("First contact ends the race, and the old divider shortcut fails", () => {
  for (const x of [-4, 0, 4, 9, -9]) {
    const r = new Race();
    for (let i = 0; i < 8500 && r.status !== "crash"; i++) {
      const delta = x - r.x - r.vx * 0.092;
      r.tick({ ...controls, left: delta < -0.045, right: delta > 0.045 });
    }
    expect(r.status).toBe("crash");
    expect(r.impact).toBe(Math.abs(x) > 8 ? "Barrier" : "Traffic");
    const d = r.d;
    r.tick(controls);
    expect(r.d).toEqual(d);
  }
});
test("Midnight Bay, independent records, saved ghost and repeatable traffic", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Game Modes").click();
  await button("Midnight Bay").click();
  await page.getByRole("button", { name: /Time Trial/ }).click();
  const run = async () => {
    await button("Play").click();
    await expect(page.getByText("Loading Midnight Bay")).toBeHidden({
      timeout: 30000,
    });
    await expect(page.getByRole("progressbar")).toHaveAttribute(
      "aria-valuemax",
      "3600",
    );
    const result = await replay(page, bayRoute);
    await expect(page.getByRole("heading", { name: "Finish!" })).toBeVisible();
    return result;
  };
  const best = await run();
  expect(best.d).toBe(3600);
  expect(best.splits).toHaveLength(6);
  expect(best.near).toBeGreaterThan(0);
  await expect(page.getByText(/New best time/)).toBeVisible();
  await page.reload();
  await button("Game Modes").click();
  await expect(button("Midnight Bay")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /Time Trial/ }).click();
  await expect(page.getByText("01:07.74")).toBeVisible();
  await button("Highway Valley").click();
  await expect(page.getByText("No finish yet")).toBeVisible();
  await button("Midnight Bay").click();
  await expect(page.getByText("Race your best run")).toBeVisible();
  expect(await run()).toEqual(best);
  await button("Main menu").click();
  await button("Game Modes").click();
  await page.getByRole("button", { name: /Personal ghost/ }).click();
  await button("Play").click();
  await expect(page.getByText("Best", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test("Ghost samples interpolate and expire without affecting physics", () => {
  const ghost = {
    car: 0,
    path: new Float32Array([0, 0, 2, 1, 12, 4, 2, 30, 6]),
  };
  expect(ghostFrame(ghost, 0.5)).toEqual({ d: 6, x: 3 });
  expect(ghostFrame(ghost, 1.5)).toEqual({ d: 21, x: 5 });
  expect(ghostFrame(ghost, 2.5)).toBeUndefined();
  const a = new Race("Time Trial", 0, "bay"),
    b = new Race("Time Trial", 0, "bay");
  a.ghost = ghost;
  for (let i = 0; i < 1500; i++) {
    a.tick(controls);
    b.tick(controls);
  }
  expect(a.status).toBe("crash");
  expect(a.d).toBe(b.d);
  expect(a.score).toBe(b.score);
  expect(a.traffic).toEqual(b.traffic);
});
test("Goblin paint, selection, complete trial, replay and cross-car ghost", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const model = "**/v12-goblin.glb";
  const trial = async () => {
    await btn("Game Modes").click();
    await page.getByRole("button", { name: /Time Trial/ }).click();
    await btn("Play").click();
    await expect(page.locator(".count")).toHaveText("3", { timeout: 25000 });
  };
  await page.goto("/");
  await btn("Garage").click();
  await expect(page.locator("canvas")).toBeVisible();
  expect(
    await page.evaluate(() =>
      performance.getEntries().some((e) => e.name.endsWith("v12-goblin.glb")),
    ),
  ).toBe(false);
  const downloaded = page.waitForResponse(model);
  await btn("Previous car").click();
  expect((await downloaded).ok()).toBe(true);
  await expect(page.getByRole("heading", { name: "V12 Goblin" })).toBeVisible();
  await expect(page.getByRole("link", { name: /ollitei/ })).toBeVisible();
  await btn("Orange").click();
  await btn("Select car").click();
  await page.reload();
  await expect(page.locator("footer")).toContainText("V12 Goblin");
  await btn("Garage").click();
  await expect(btn("Orange")).toHaveAttribute("aria-pressed", "true");
  await btn("Main menu").click();
  await trial();
  await page.keyboard.press("c");
  await expect(page.locator(".dash")).toBeVisible();
  await page.keyboard.press("c");
  const run = await replay(page, [
    [238.57058802482518, 4.6],
    [815.1341002024801, 3.4],
    [999.7574453753905, 4.6],
    [1184.3843132861555, 3.4],
    [1237.1345788441804, 4.6],
    [1289.8850354398053, 3.4],
    [1474.5145941486498, 4.6],
    [1553.6369163964189, 3.4],
    [1711.8885337294219, 4.6],
    [1949.26428304058, 3.4],
    [2054.764619862553, 4.6],
    [2081.1433343089725, 3.4],
    [2344.892824913741, 4.6],
    [2740.5224754058945, 3.4],
    [2872.396092095379, 4.6],
  ]);
  expect(run.d).toBe(3000);
  expect(run.near).toBeGreaterThan(0);
  await btn("Replay").click();
  await expect(btn("Exit replay")).toBeVisible();
  expect(await replay(page, [])).toEqual(run);
  await btn("Main menu").click();
  await btn("Garage").click();
  await btn("Next car").click();
  await btn("Select car").click();
  await page.reload();
  await expect(page.locator("footer")).toContainText("Vektor GT");
  const ghostLoad = page.waitForResponse(model);
  await trial();
  expect((await ghostLoad).ok()).toBe(true);
  await expect(page.locator(".target")).toContainText("Ghost");
  await expect(page.getByRole("progressbar")).not.toHaveAttribute(
    "aria-valuenow",
    "0",
    { timeout: 16000 },
  );
  expect(errors).toEqual([]);
});
