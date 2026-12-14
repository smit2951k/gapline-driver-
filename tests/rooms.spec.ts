import { test, expect, type Page } from "@playwright/test";
import WebSocket from "ws";
import { Race, controls } from "../src/sim.ts";
import type { Room, Frame } from "../src/protocol.ts";

test.use({ channel: "chromium" });
test("Room crash restarts from the crash point in simulation", () => {
  const r = new Race("Quick Race", 0, "valley");
  r.respawnOnCrash = true;
  for (let i = 0; i < 1500 && r.crashes === 0; i++) r.tick(controls);
  expect(r.crashes).toBe(1);
  expect(r.impact).toBe("Traffic");
  expect(r.status).toBe("running");
  const crashD = r.d;
  expect(crashD).toBeGreaterThan(200);
  expect(r.v).toBe(0);
  for (let i = 0; i < 180; i++) r.tick(controls);
  expect(r.status).toBe("running");
  expect(r.d).toBeGreaterThan(crashD);
});

test("Two drivers, a passenger, live switching, and crash respawn", async ({
  browser,
  page,
}) => {
  const other = await browser.newPage(),
    guest = await browser.newPage();
  const errors: string[] = [];
  const button = (p: Page, name: RegExp) => p.getByRole("button", { name });
  const enter = async (p: Page, name: string) => {
    p.on("pageerror", (e) => {
      errors.push(e.message);
    });
    await p.goto("/");
    if (p === other) {
      await button(p, /^Garage$/).click();
      await button(p, /Previous car/).click();
      await button(p, /Select car/).click();
      await button(p, /Main menu/).click();
    }
    await button(p, /Game Modes/).click();
    await button(p, /Multiplayer/).click();
    await expect(p.locator(".status")).toHaveText("Offline");
    await p.getByLabel("Driver name").fill(name);
  };
  await Promise.all([
    enter(page, "Rey"),
    enter(other, "Sol"),
    enter(guest, "Passenger"),
  ]);
  await guest.setViewportSize({ width: 390, height: 844 });
  await button(page, /Create room/).click();
  await expect(page.locator(".status")).toHaveText("Connected");
  const code = await page.locator(".room-code strong").innerText();
  for (const p of [other, guest]) {
    await p.getByLabel("Room code").fill(code);
    if (p === guest) await button(p, /Join as passenger/).click();
    await button(p, /Join room/).click();
    await expect(p.locator(".room-code strong")).toHaveText(code);
  }
  await expect(page.getByText("V12 Goblin")).toBeVisible();
  await expect(page.getByText("3 / 12 seats")).toBeVisible();
  expect(
    await guest
      .locator("section")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await guest.setViewportSize({ width: 900, height: 560 });
  await button(page, /Start race/).click();
  await expect(guest.locator(".live")).toContainText("Rey", { timeout: 35000 });
  await expect(guest.locator(".touch")).toHaveCount(0);
  await button(guest, /Next driver/).click();
  await expect(guest.locator(".live")).toContainText("Sol");
  await guest.keyboard.press("c");
  await expect(guest.locator(".dash")).toBeVisible();
  await expect(page.locator(".live")).toContainText("P1 / 2");
  await page.keyboard.down("a");
  await expect(page.locator(".notice")).toContainText("Barrier hit", {
    timeout: 10000,
  });
  await page.keyboard.up("a");
  const atCrash = Number(
    await page.getByRole("progressbar").getAttribute("aria-valuenow"),
  );
  expect(atCrash).toBeGreaterThan(0);
  await expect(page.locator(".live")).toContainText("/ 2");
  await expect
    .poll(
      async () =>
        Number(
          await page.getByRole("progressbar").getAttribute("aria-valuenow"),
        ),
      { timeout: 6000 },
    )
    .toBeGreaterThan(atCrash + 20);
  await page.close();
  await guest.keyboard.press("Escape");
  await button(guest, /Settings/).click();
  await button(guest, /Paused/).click();
  await expect(guest.getByText("Live race")).toBeVisible();
  await button(guest, /Leave room/).click();
  await expect(guest.getByText("All 72 tracks")).toBeVisible();
  expect(errors).toEqual([]);
  await Promise.all([other.close(), guest.close()]);
});

test("Twelve synchronized drivers, room capacity, host transfer and crash respawn", async ({
  baseURL,
}) => {
  const clients: WebSocket[] = [];
  const join = async (code: string) => {
    const ws = new WebSocket(baseURL!.replace("http:", "ws:") + "/race-room");
    clients.push(ws);
    let room: Room | undefined,
      frame: Frame | undefined,
      error = "";
    ws.on("open", () =>
      ws.send(
        JSON.stringify({ type: "join", code, name: "Test", track: "bay" }),
      ),
    );
    ws.on("message", (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.type === "room") {
        room = msg;
        if (msg.phase === "loading") ws.send(JSON.stringify({ type: "ready" }));
      } else if (msg.type === "frame") frame = msg;
      else error = msg.message;
    });
    await expect.poll(() => !!room || !!error).toBe(true);
    return {
      ws,
      get room() {
        return room!;
      },
      get frame() {
        return frame;
      },
      get error() {
        return error;
      },
    };
  };
  try {
    const host = await join("");
    const group = await Promise.all(
      Array.from({ length: 11 }, () => join(host.room.code)),
    );
    expect(group[0].room.track).toBe("bay");
    expect((await join(host.room.code)).error).toContain("12 seats");
    group[0].ws.send(JSON.stringify({ type: "start" }));
    expect(host.room.phase).toBe("lobby");
    host.ws.send(JSON.stringify({ type: "start" }));
    await expect.poll(() => host.frame?.board.length).toBe(12);
    await expect.poll(() => host.frame?.board[0].d).toBeGreaterThan(0);
    expect(new Set(host.frame!.board.map((d) => d.d)).size).toBe(1);
    host.ws.close();
    await expect.poll(() => group[0].room.host).not.toBe(host.room.self);
    await expect
      .poll(() => group[0].frame?.details.crashes ?? 0, { timeout: 14000 })
      .toBeGreaterThanOrEqual(1);
    const crashD = group[0].frame!.board.find(
      (d) => d.id === group[0].room.self,
    )!.d;
    expect(group[0].frame!.board.every((d) => d.status === "running")).toBe(
      true,
    );
    await expect
      .poll(
        () => group[0].frame!.board.find((d) => d.id === group[0].room.self)!.d,
        { timeout: 6000 },
      )
      .toBeGreaterThan(crashD + 15);
  } finally {
    for (const ws of clients) ws.close();
  }
});
test("Lost server connection and manual return", async ({ page }) => {
  let drop: () => void;
  await page.routeWebSocket("**/race-room", (ws) => {
    drop = () => ws.close();
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Multiplayer lobby/ }).click();
  await page.getByLabel("Driver name").fill("Rey");
  await page.getByRole("button", { name: /Create room/ }).click();
  await expect(page.locator(".status")).toHaveText("Connecting");
  await expect.poll(() => typeof drop).toBe("function");
  drop!();
  await expect(page.locator(".status")).toHaveText("Connection lost");
  await page.getByRole("button", { name: "Main menu" }).click();
  await expect(page.locator(".status")).toHaveText("Connection lost");
});

test("A rejected room code leaves the lobby offline", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Multiplayer lobby" }).click();
  await page.getByLabel("Room code").fill("000000");
  await page.getByRole("button", { name: "Join room" }).click();
  await expect(page.getByRole("alert")).toContainText("Room not found");
  await expect(page.locator(".status")).toHaveText("Offline");
});
