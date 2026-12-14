import { tracks, type TrackId, type Track } from "./tracks.ts";
export const names = [
  "Vektor GT",
  "Apex R",
  "Strata S",
  "Blitz RS",
  "Kairo X",
  "Tempest V",
  "Nova RS",
  "Rift GTR",
  "Solstice Z",
  "V12 Goblin",
];
export const unlock = [
  0, 1400, 3800, 7000, 14000, 30000, 50000, 70000, 95000, 0,
];
export const speed = [228, 235, 240, 248, 252, 260, 268, 276, 285, 236];
export const paint = [
  "#8c27ff",
  "#09bcfc",
  "#ef3046",
  "#ff9728",
  "#37d09b",
  "#efeffa",
  "#353646",
];
export type Mode = "Quick Race" | "Time Trial" | "Endless Highway";
export const response = [10, 11.5, 9.6, 12, 10.8, 11.9, 10.2, 12.5, 13, 10.6];
export const models = [0, 1, 2, 3, 4, 5, 6, 12, 13, 14];
export const goblinId = models.indexOf(14);
export const handling = [9.3, 9.6, 9.8, 10, 10.2, 10.3, 10.1, 10.4, 10.5, 9.35];
export const splits = 6;
export type Ghost = { car: number; path: Float32Array };
export function ghostFrame(ghost: Ghost, t: number) {
  const path = ghost.path;
  if (t < 0 || t > path[path.length - 3] || path.length < 6) return;
  let a = 0,
    b = path.length / 3 - 1;
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    if (path[3 * mid] <= t) a = mid;
    else b = mid;
  }
  a *= 3;
  b *= 3;
  const q = (t - path[a]) / (path[b] - path[a]);
  return {
    d: path[a + 1] + (path[b + 1] - path[a + 1]) * q,
    x: path[a + 2] + (path[b + 2] - path[a + 2]) * q,
  };
}
export const step = 1 / 120;
export const controls = {
  left: false,
  right: false,
  brake: false,
  boost: false,
};
export type Input = typeof controls & { axis?: number };
export const clamp = (x: number, a: number, b: number) =>
  Math.max(a, Math.min(x, b));
export const laneX = (lane: number) => lane * 4 - 6;
export type MotionState = {
  car: number;
  x: number;
  vx: number;
  v: number;
  d: number;
  steer: number;
  braking: boolean;
};
export function advanceMotion(
  s: MotionState,
  input: Input,
  dt: number,
  edge: number,
) {
  const max = (speed[s.car] - (input.boost ? 0 : 25)) / 3.6;
  s.braking = input.brake;
  const accel = input.brake
    ? -17
    : s.v > max
      ? -4
      : (input.boost ? 12 : 9) - s.v * 0.084;
  s.v = clamp(s.v + accel * dt, 0, speed[s.car] / 3.6);
  s.steer = clamp(
    Number(input.right) - Number(input.left) + (input.axis ?? 0),
    -1,
    1,
  );
  s.vx +=
    (s.steer * Math.min(s.v * 0.52, handling[s.car]) - s.vx) *
    dt *
    response[s.car];
  if (s.v < 0.01) s.vx = 0;
  const nextX = s.x + s.vx * dt;
  s.x = clamp(nextX, -7.65, edge);
  s.d += s.v * dt;
  return nextX <= -7.65 || nextX >= edge;
}
type Command = { tick: number; input: Input };
export class Race {
  // Solo replays record changes to controls, never positions or scores.
  inputs?: Command[];
  playback?: Command[];
  private ticks = 0;
  private cursor = 0;
  readonly id: TrackId;
  readonly track: Track;
  ghost?: Ghost;
  readonly recording: number[] = [0, 0, 2];
  mode: Mode;
  car: number;
  x = 2;
  vx = 0;
  v = 0;
  d = 0;
  time = 0;
  count = 3;
  steer = 0;
  braking = false;
  status: "count" | "running" | "crash" | "won" = "count";
  bonus = 0;
  passes = 0;
  near = 0;
  combo = 0;
  bestCombo = 0;
  chain = 0;
  message = "";
  notice = 0;
  top = 0;
  checkpoints: number[] = [];
  previous: number[] = [];
  improved = false;
  impact: "Traffic" | "Barrier" | null = null;
  respawnOnCrash = false;
  crashes = 0;
  recover = 0;
  grace = 0;
  constructor(mode: Mode = "Quick Race", car = 0, id: TrackId = "valley") {
    this.id = id;
    this.track = tracks[id];
    this.seed = this.track.seed;
    this.mode = mode;
    this.car = car;
    this.spawn();
  }
  get finite() {
    return this.mode !== "Endless Highway";
  }
  get score() {
    return Math.floor(this.d) + this.bonus;
  }
  get section() {
    return Math.min(
      splits - 1,
      Math.floor(this.d / (this.track.length / splits)),
    );
  }
  edgeAt(d = this.d) {
    const position = (d % this.track.length) - this.track.works;
    return (
      7.65 -
      0.62 *
        clamp((position + 20) / 17, 0, 1) *
        clamp((320 - position) / 17, 0, 1)
    );
  }
  private crashAt(cause: "Traffic" | "Barrier", edge = this.edgeAt()) {
    this.crashes++;
    this.impact = cause;
    this.v = 0;
    this.vx = 0;
    this.steer = 0;
    this.braking = false;
    this.combo = 0;
    this.chain = 0;
    this.recover = 0.55;
    this.grace = 2.2;
    this.message = cause + " hit · Restarting";
    this.notice = 1.6;
    let bestX = clamp(0, -6.2, edge - 1.2);
    let bestClear = -1;
    for (let lane = 0; lane < 4; lane++) {
      const lx = clamp(laneX(lane), -6.2, edge - 1.2);
      let minDz = Infinity;
      for (const t of this.traffic) {
        if (!t.active) continue;
        if (Math.abs(t.x - lx) < 1.8)
          minDz = Math.min(minDz, Math.abs(t.d - this.d));
      }
      if (minDz > bestClear) {
        bestClear = minDz;
        bestX = lx;
      }
    }
    this.x = bestX;
  }
  tick(input: Input) {
    if (this.status === "count") {
      this.count = Math.max(0, this.count - step);
      if (this.count < 1e-8) {
        this.count = 0;
        this.status = "running";
      }
      return;
    }
    if (this.status !== "running") return;
    if (this.inputs) {
      const prev = this.inputs.at(-1)?.input;
      if (
        !prev ||
        input.left !== prev.left ||
        input.right !== prev.right ||
        input.boost !== prev.boost ||
        input.brake !== prev.brake ||
        input.axis !== prev.axis
      )
        this.inputs.push({ tick: this.ticks, input: { ...input } });
    }
    if (this.playback) {
      if (this.playback[this.cursor + 1]?.tick === this.ticks) this.cursor++;
      input = this.playback[this.cursor].input;
    }
    this.ticks++;
    this.time += step;
    if (this.grace > 0) this.grace = Math.max(0, this.grace - step);
    if (this.recover > 0) {
      this.recover = Math.max(0, this.recover - step);
      this.v = 0;
      this.vx = 0;
      this.steer = 0;
      this.braking = false;
      this.advanceTraffic();
      return;
    }
    const edge = this.edgeAt();
    const prevD = this.d;
    const hitBarrier = advanceMotion(this, input, step, edge);
    this.top = Math.max(this.top, this.v);
    if (hitBarrier) {
      if (this.grace > 0) {
        this.vx = 0;
      } else if (this.respawnOnCrash) {
        this.d = prevD;
        this.crashAt("Barrier", edge);
        return;
      } else {
        this.d = prevD;
        this.impact = "Barrier";
        this.status = "crash";
        return;
      }
    }
    if (this.advanceTraffic()) return;
    if (
      this.finite &&
      this.d >= ((this.checkpoints.length + 1) * this.track.length) / splits
    )
      this.checkpoints.push(this.time);
    // Distance sampling bounds the replay size even if the player stops.
    const finish = this.d >= this.track.length;
    if (
      this.mode === "Time Trial" &&
      (finish || this.d - this.recording[this.recording.length - 2] >= 1)
    )
      this.recording.push(
        this.time,
        Math.min(this.d, this.track.length),
        this.x,
      );
    if (this.finite && finish) {
      this.status = "won";
      this.d = this.track.length;
      this.bonus += 2000;
    }
  }

  seed: number;
  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  traffic = Array.from({ length: 28 }, () => new Vehicle());
  serial = 0;
  spawn() {
    let far = Math.max(this.d, ...this.traffic.map((t) => t.d));
    while (far < this.d + 350) {
      const t = this.traffic.find((t) => !t.active);
      if (!t) return;
      const n = this.serial++;
      const gap = this.track.gaps[this.section];
      far += [25, 36, 50, 55][n] ?? gap * (0.79 + this.random() * 0.42);
      let lane =
        (this.track.night ? [3, 2, 0, 1] : [1, 3, 2, 0])[n] ??
        Math.floor(this.random() * 4);
      for (
        let j = 0;
        j < 4 &&
        this.traffic.some((o) => o.active && o.lane === lane && far - o.d < 48);
        j++
      )
        lane = (lane + 1) % 4;
      const kind = [6, 7, 9, 8][n] ?? Math.floor(this.random() * 6) + 6;
      const target =
        [17, 20, 18, 25][n] ?? (kind >= 9 ? 15 : 18) + this.random() * 9;
      const offset = 0.27 * Math.sin(3.64 * n + 1.6);
      Object.assign(t, {
        active: true,
        offset,
        d: far,
        lane,
        from: lane,
        x: laneX(lane) + offset,
        kind,
        v: target,
        target,
        change: 1,
        wait: 3 + this.random() * 7,
        length: [4.5, 4.5, 4.5, 5.36, 8.7, 10.3][kind - 6],
        width: kind >= 9 ? 2.3 : 1.95,
        scored: false,
        closest: Infinity,
        shade: Math.floor(this.random() * 6),
      });
    }
  }
  advanceTraffic() {
    if (this.chain > 0) {
      this.chain -= step;
      if (this.chain <= 0) this.combo = 0;
    }
    this.notice -= step;
    for (const t of this.traffic) {
      if (!t.active) continue;
      if (t.d < this.d - 52) {
        t.active = false;
        t.d = 0;
        continue;
      }
      let speed = t.target;
      for (const o of this.traffic) {
        if (!o.active || o === t || o.d <= t.d) continue;
        if (
          o.lane === t.lane ||
          o.from === t.lane ||
          o.lane === t.from ||
          o.from === t.from
        ) {
          const room = o.d - t.d - (o.length + t.length) / 2;
          speed = Math.min(speed, Math.max(0, o.v + (room - 12) * 0.65));
        }
      }
      t.v += clamp(speed - t.v, -step * 7, step * 2);
      t.d += t.v * step;
      const dz = t.d - this.d;
      if ((t.wait -= step) <= 0 && t.change === 1 && dz > 100 && dz < 260) {
        t.wait = 5 + this.random() * 7;
        const to = t.lane + (this.random() > 0.5 ? 1 : -1);
        if (
          to >= 0 &&
          to <= 3 &&
          !this.traffic.some(
            (o) =>
              o.active &&
              (o.from === to || o.lane === to) &&
              Math.abs(t.d - o.d) < 43,
          )
        ) {
          t.lane = to;
          t.change = 0;
        }
      }
      if (t.change < 1) {
        t.change = Math.min(1, t.change + step / 2.45);
        const a = t.change;
        t.x =
          laneX(t.from) +
          t.offset +
          (t.lane - t.from) * 4 * a * a * (3 - 2 * a);
        if (a === 1) t.from = t.lane;
      }
      const extent = t.length / 2 + 2.08;
      if (Math.abs(dz) < extent) {
        if (this.recover > 0 || this.grace > 0) continue;
        const clearance = Math.abs(this.x - t.x) - (0.95 + t.width * 0.49);
        if (clearance < 0) {
          if (this.respawnOnCrash) {
            this.crashAt("Traffic");
            return true;
          }
          this.impact = "Traffic";
          this.status = "crash";
          return true;
        }
        t.closest = Math.min(t.closest, clearance);
      } else if (!t.scored && dz <= -extent) {
        t.scored = true;
        this.passes++;
        if (t.closest < 1.12) {
          this.combo = Math.min(this.combo + 1, 8);
          this.chain = 4;
          this.near++;
          this.bestCombo = Math.max(this.combo, this.bestCombo);
          this.bonus += 250 * this.combo;
          this.message = "Near miss  +" + 250 * this.combo;
        } else {
          this.bonus += 65;
          this.message = "Overtake  +65";
        }
        this.notice = 1.15;
      }
    }
    if (!this.traffic.some((t) => t.d >= this.d + 350)) this.spawn();
  }
}
class Vehicle {
  active = false;
  offset = 0;
  kind = 6;
  lane = 0;
  from = 0;
  v = 0;
  target = 0;
  x = 0;
  d = 0;
  wait = 0;
  change = 1;
  length = 0;
  width = 0;
  scored = false;
  closest = Infinity;
  shade = 0;
}
