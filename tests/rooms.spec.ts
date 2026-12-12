import { test, expect, type Page } from "@playwright/test";
import WebSocket from "ws";
import type { Room, Frame } from "../src/protocol.ts";

test.use({ channel: "chromium" });
test("Two drivers, a passenger, live switching, results and rematch", async ({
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
    await button(p, /Game Modes/).click();
    await button(p, /Multiplayer/).click();
    await p.getByLabel("Driver name").fill(name);
  };
  await Promise.all([
    enter(page, "Rey"),
    enter(other, "Sol"),
    enter(guest, "Passenger"),
  ]);
  await guest.setViewportSize({ width: 390, height: 844 });
  await button(page, /Create room/).click();
  const code = await page.locator(".room-code strong").innerText();
  for (const p of [other, guest]) {
    await p.getByLabel("Room code").fill(code);
    if (p === guest) await button(p, /Join as passenger/).click();
    await button(p, /Join room/).click();
    await expect(p.locator(".room-code strong")).toHaveText(code);
  }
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
  await expect(page.locator(".live")).toContainText("Crashed", {
    timeout: 10000,
  });
  await expect(guest.getByText("Race results")).toBeVisible({ timeout: 16000 });
  await expect(guest.getByText("389 pts", { exact: false })).toBeVisible();
  await button(page, /Race again/).click();
  await expect(guest.getByRole("progressbar")).toBeVisible();
  await page.close();
  await guest.keyboard.press("Escape");
  await button(guest, /Leave room/).click();
  await expect(guest.getByText("All 72 tracks")).toBeVisible();
  expect(errors).toEqual([]);
  await Promise.all([other.close(), guest.close()]);
});

test("Twelve synchronized drivers, room capacity, host transfer and server collision", async ({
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
      .poll(() => group[0].room.phase, { timeout: 14000 })
      .toBe("results");
    expect(
      group[0].room.board.every(
        (d) => d.status === "crash" && d.impact === "Traffic",
      ),
    ).toBe(true);
  } finally {
    for (const ws of clients) ws.close();
  }
});
