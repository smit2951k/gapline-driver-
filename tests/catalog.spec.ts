import { test, expect } from "@playwright/test";
import { Race, controls, clamp } from "../src/sim.ts";
import { courseIds, tracks, regions } from "../src/tracks.ts";

// Try short steering segments and backtrack at collisions. Only the driver's
// inputs change. Every branch uses the normal countdown, traffic and bounds.
function findLine(r: Race, visited: Set<string>): boolean {
  if (r.status === "won") return true;
  const key = [
    Math.round(r.time * 120),
    Math.round(r.x * 2),
    Math.round(r.vx / 3),
  ].join(":");
  if (visited.has(key)) return false;
  visited.add(key);
  if (visited.size > 2700) return false;
  const choices = [-6, -4.6, -3.4, -2, -0.65, 0.65, 2, 3.4, 4.6, 6];
  choices.sort((a, b) => Math.abs(a - r.x) - Math.abs(b - r.x));
  for (const goal of choices) {
    if (Math.abs(goal - r.x) > 4.7) continue;
    const next = Object.assign(Object.create(Race.prototype), r, {
      traffic: r.traffic.map((t) => ({ ...t })),
      checkpoints: r.checkpoints.slice(),
    });
    for (let i = 0; i < 54; i++) {
      const axis = clamp((goal - next.x - next.vx * 0.092) * 2.6, -1, 1);
      next.tick({ ...controls, axis });
    }
    if (next.status !== "crash" && findLine(next, visited)) return true;
  }
  return false;
}
test("All 72 courses can be finished using just steering", () => {
  expect(regions).toHaveLength(10);
  expect(courseIds).toHaveLength(72);
  expect(new Set(courseIds.map((id) => tracks[id].seed)).size).toBe(72);
  for (const id of courseIds) {
    const r = new Race("Quick Race", 0, id);
    while (r.status === "count") r.tick(controls);
    expect.soft(findLine(r, new Set()), id).toBe(true);
  }
});
