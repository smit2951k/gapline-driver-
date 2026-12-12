import { WebSocket, WebSocketServer } from "ws";
import { randomInt } from "node:crypto";
import type { Server as HttpServer } from "node:http";
import {
  Race,
  step,
  clamp,
  controls,
  laneX,
  paint,
  names,
  type Input,
} from "../src/sim.ts";
import { tracks } from "../src/tracks.ts";
import type { Member, Driver, Room, Reply, Frame } from "../src/protocol.ts";

type Seat = {
  user: Member;
  ws: WebSocket;
  input: Input;
  ack: number;
  ready: boolean;
  watch: number;
  race?: Race;
  lastInput: number;
};
type Match = {
  code: string;
  track: string;
  seats: Seat[];
  phase: Room["phase"];
  started: number;
  ticks: number;
};
function send(ws: WebSocket, data: Reply) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function standings(m: Match) {
  const list: Driver[] = [];
  for (const { user, race: r } of m.seats) {
    if (!r) continue;
    const { x, d, v, vx, time, status, score, near, passes, impact } = r;
    list.push({
      id: user.id,
      x,
      d,
      v,
      vx,
      time,
      status,
      score,
      near,
      passes,
      impact,
    });
  }
  return list.sort((a, b) => b.d - a.d || a.time - b.time || a.id - b.id);
}
function inform(m: Match) {
  const members = m.seats.map((p) => p.user);
  const board = standings(m);
  for (const s of m.seats)
    send(s.ws, {
      type: "room",
      code: m.code,
      track: m.track,
      phase: m.phase,
      self: s.user.id,
      host: members[0].id,
      members,
      board,
    });
}
function active(s: Seat) {
  return s.race?.status === "running" || s.race?.status === "count";
}
function startRound(m: Match) {
  m.phase = "loading";
  m.started = performance.now();
  m.ticks = 0;
  const grid = [2, 1, 3, 0];
  let slot = 0;
  for (const s of m.seats) {
    if (s.user.passenger) {
      s.race = undefined;
    } else {
      const race = new Race("Quick Race", s.user.car, m.track);
      race.respawnOnCrash = true;
      race.x = laneX(grid[slot++ % grid.length]);
      s.race = race;
    }
    s.input = { ...controls };
    s.ack = 0;
    s.ready = false;
    s.watch = 0;
  }
  inform(m);
}
function snapshot(m: Match) {
  const board = standings(m);
  const frames = new Map<number, Frame>();
  for (const s of m.seats) {
    if (s.ws.bufferedAmount > 16000) continue;
    const target = active(s)
      ? s
      : (m.seats.find((p) => p.user.id === s.watch && active(p)) ??
        m.seats.find(active));
    if (!target?.race) continue;
    const watch = target.user.id;
    s.watch = watch;
    let frame = frames.get(watch);
    if (!frame) {
      const {
        count,
        braking,
        bonus,
        combo,
        chain,
        message,
        notice,
        steer,
        crashes,
        recover,
        grace,
        traffic,
      } = target.race;
      frame = {
        type: "frame",
        watch,
        ack: target.ack,
        board,
        details: {
          count,
          braking,
          bonus,
          combo,
          chain,
          message,
          notice,
          steer,
          crashes,
          recover,
          grace,
        },
        traffic: [],
      };
      traffic.forEach((t, i) => {
        if (t.active)
          frame!.traffic.push([
            i,
            t.kind,
            t.shade,
            +t.d.toFixed(3),
            +t.x.toFixed(3),
            +t.v.toFixed(2),
            t.lane,
            t.from,
            +t.change.toFixed(3),
            t.length,
          ]);
      });
      frames.set(watch, frame);
    }
    send(s.ws, frame);
  }
}
function update(m: Match, now: number) {
  if (m.phase === "loading") {
    if (m.seats.some((p) => p.race && !p.ready)) {
      if (now - m.started > 30000) {
        for (const s of m.seats)
          if (s.race && !s.ready) s.ws.close(4001, "Loading timed out");
      }
      return;
    }
    m.phase = "racing";
    m.started = now;
    inform(m);
  }
  if (m.phase !== "racing") return;
  const target = Math.floor((now - m.started) / (step * 1000));
  // Everyone in this room advances by exactly the same number of simulation steps.
  for (const s of m.seats) {
    if (!s.race || !active(s)) continue;
    if (now - s.lastInput > 700) s.input = { ...controls };
    for (let i = m.ticks; i < target; i++) s.race.tick(s.input);
  }
  m.ticks = target;
  if (!m.seats.some(active) || now - m.started > 210000) {
    m.phase = "results";
    inform(m);
  } else snapshot(m);
}
function index(n: unknown, count: number) {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n < count
    ? n
    : 0;
}

function isAllowedOrigin(
  origin: string | undefined,
  host: string | undefined,
) {
  if (!origin) return true;
  const configured = process.env.ALLOWED_ORIGINS?.trim();
  if (!configured) return true;
  const list = configured
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes("*")) return true;
  const sameOrigin = host ? ["http://" + host, "https://" + host] : [];
  return sameOrigin.includes(origin) || list.includes(origin);
}

export function attachRooms(server: HttpServer) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  const rooms = new Map<string, Match>();
  let serial = 0;
  server.on("upgrade", (req, socket, head) => {
    const pathname = req.url?.split("?")[0];
    if (pathname !== "/race-room") return;
    if (!isAllowedOrigin(req.headers.origin, req.headers.host)) {
      socket.destroy();
      return;
    }
    if ("setNoDelay" in socket && typeof socket.setNoDelay === "function")
      socket.setNoDelay(true);
    wss.handleUpgrade(req, socket, head, (ws) =>
      wss.emit("connection", ws, req),
    );
  });
  wss.on("connection", (ws) => {
    let room: Match | undefined, seat: Seat | undefined;
    let windowStart = performance.now(),
      messages = 0;
    const timeout = setTimeout(() => ws.close(4000, "Join timed out"), 10000);
    const fail = (message: string) => send(ws, { type: "error", message });
    ws.on("error", () => ws.terminate());
    ws.on("message", (data) => {
      const now = performance.now();
      if (now - windowStart >= 1000) {
        messages = 0;
        windowStart = now;
      }
      if (++messages > 100) return ws.close(4000, "Too many messages");
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return ws.close(4000, "Invalid data");
      }
      if (!msg || typeof msg !== "object") return;
      if (!room || !seat) {
        if (msg.type !== "join") return;
        const create = msg.code === "";
        const passenger = !create && msg.passenger === true;
        let code = String(msg.code);
        if (create) {
          if (rooms.size >= 200) return fail("Server busy. Try again later.");
          do {
            code = randomInt(100000, 1000000).toString();
          } while (rooms.has(code));
          const track =
            typeof msg.track === "string" && Object.hasOwn(tracks, msg.track)
              ? msg.track
              : "valley";
          rooms.set(code, {
            code,
            track,
            phase: "lobby",
            seats: [],
            ticks: 0,
            started: now,
          });
        }
        const m = rooms.get(code);
        if (!m) return fail("Room not found. Check the six digits.");
        if (m.seats.length >= 12) return fail("All 12 seats are taken.");
        if (!passenger && (m.phase === "racing" || m.phase === "loading"))
          return fail("Race in progress. Join as a passenger.");
        const name =
          String(msg.name ?? "")
            .replace(/[^a-zA-Z0-9 _-]/g, "")
            .trim()
            .slice(0, 16) || "Driver " + (serial + 1);
        const user = {
          id: ++serial,
          name,
          car: index(msg.car, names.length),
          color: index(msg.color, paint.length),
          passenger,
        };
        seat = {
          ws,
          user,
          ack: 0,
          ready: false,
          watch: 0,
          input: { ...controls },
          lastInput: now,
        };
        room = m;
        m.seats.push(seat);
        clearTimeout(timeout);
        inform(m);
        return;
      }
      if (
        msg.type === "start" &&
        room.seats[0] === seat &&
        (room.phase === "lobby" || room.phase === "results") &&
        room.seats.some((p) => !p.user.passenger)
      )
        startRound(room);
      if (msg.type === "ready") seat.ready = true;
      if (msg.type === "watch" && !active(seat) && Number.isInteger(msg.id))
        seat.watch = msg.id;
      if (msg.type === "input" && active(seat) && Number.isFinite(msg.axis)) {
        if (typeof msg.seq === "number" && Number.isInteger(msg.seq))
          seat.ack = msg.seq;
        seat.input = {
          left: false,
          right: false,
          axis: clamp(msg.axis, -1, 1),
          boost: msg.boost === true,
          brake: msg.brake === true,
        };
        seat.lastInput = now;
      }
    });
    ws.on("close", () => {
      clearTimeout(timeout);
      if (!room || !seat) return;
      room.seats.splice(room.seats.indexOf(seat), 1);
      if (!room.seats.length) {
        rooms.delete(room.code);
        return;
      }
      if (!room.seats.some((s) => !s.user.passenger)) {
        rooms.delete(room.code);
        for (const s of room.seats) s.ws.close(4002, "All drivers left");
        return;
      }
      inform(room);
    });
  });
  const timer = setInterval(() => {
    const now = performance.now();
    for (const room of rooms.values()) update(room, now);
  }, 1000 / 40);
  const alive = new WeakSet<WebSocket>();
  wss.on("connection", (ws) => {
    alive.add(ws);
    ws.on("pong", () => alive.add(ws));
  });
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.delete(ws)) ws.terminate();
      else ws.ping();
    }
  }, 15000);
  server.on("close", () => {
    clearInterval(timer);
    clearInterval(ping);
    for (const ws of wss.clients) ws.terminate();
    wss.close();
  });
}
