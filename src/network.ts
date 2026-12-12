import { Race, clamp, speed, handling, response, type Input } from "./sim";
import { useGame, update, clearControls } from "./store";
import type { Frame, Reply, Room } from "./protocol";

const get = useGame.getState,
  set = useGame.setState;
let socket: WebSocket | undefined;
let lastInput = 0,
  stamp = 0,
  syncedWatch = 0;
let lastSent = { axis: 0, brake: false, boost: false };
export const stream: { frame?: Frame; elapsed: number } = { elapsed: 0 };
export function sendRoom(message: object) {
  if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify(message));
}
function resetStream() {
  stream.frame = undefined;
  stream.elapsed = 0;
  lastInput = 0;
  syncedWatch = 0;
  lastSent = { axis: 0, brake: false, boost: false };
  clearControls();
}
export function leaveRoom(error?: string) {
  const old = socket;
  socket = undefined;
  old?.close();
  resetStream();
  set({
    page: error ? "Multiplayer" : "Game Modes",
    race: null,
    ready: false,
    room: undefined,
    connecting: false,
    connectionError: error,
  });
}
useGame.subscribe((state, last) => {
  if (state.page === "home" && (last.room || last.connecting)) leaveRoom();
});
if (import.meta.hot) import.meta.hot.dispose(() => socket?.close());

function roomChange(room: Room) {
  const { room: old, save } = get();
  if (room.phase === "results" || room.phase === "lobby") {
    const score = room.board.find((d) => d.id === room.self)?.score;
    if (score && room.phase === "results" && old?.phase === "racing")
      update({ xp: save.xp + score });
    resetStream();
    set({
      room,
      connecting: false,
      page: "Multiplayer",
      ready: false,
      race: null,
    });
  } else if (!old || old.phase === "results" || old.phase === "lobby") {
    resetStream();
    const driver =
      room.members.find((m) => m.id === room.self && !m.passenger) ??
      room.members.find((m) => !m.passenger)!;
    const race = new Race("Quick Race", driver.car, room.track);
    set({ room, connecting: false, page: "race", ready: false, race });
  } else set({ room });
}
export function getRoomServerUrl() {
  const configured = import.meta.env.VITE_ROOM_SERVER_URL?.trim();
  if (configured) return configured.replace(/^http(s?):\/\//i, "ws$1://");
  return (
    (location.protocol === "https:" ? "wss://" : "ws://") +
    location.host +
    "/race-room"
  );
}
export function joinRoom(name: string, code: string, passenger: boolean) {
  if (socket) return;
  const { save } = get();
  set({ connecting: true, connectionError: undefined });
  const ws = new WebSocket(getRoomServerUrl());
  socket = ws;
  const timeout = setTimeout(() => {
    if (socket === ws && get().connecting)
      leaveRoom("The room server did not respond.");
  }, 10000);
  ws.onopen = () => {
    if (socket === ws)
      sendRoom({
        type: "join",
        name,
        code,
        passenger,
        car: save.car,
        color: save.colors[save.car],
        track: save.track,
      });
  };
  ws.onclose = (e) => {
    clearTimeout(timeout);
    if (socket === ws)
      leaveRoom(
        e.reason || "Connection lost. Check the room server and try again.",
      );
  };
  ws.onmessage = (e) => {
    if (socket !== ws) return;
    const msg: Reply = JSON.parse(e.data);
    if (msg.type === "error") return leaveRoom(msg.message);
    if (msg.type === "room") {
      clearTimeout(timeout);
      roomChange(msg);
      return;
    }
    const old = stream.frame;
    stream.frame = msg;
    stamp = performance.now();
    if (old?.watch !== msg.watch) {
      const { race, room } = get();
      const driver = room?.members.find((m) => m.id === msg.watch);
      if (driver && race) {
        race.car = driver.car;
        set({ room: { ...room! } });
      }
    }
  };
}
export function raceOnline(r: Race, input: Input, dt = 1 / 60) {
  const frame = stream.frame;
  const { room, page } = get();
  if (!frame || !room) return;
  const now = performance.now();
  const stepDt = clamp(dt, 0, 0.05);
  const elapsed = clamp((now - stamp) / 1000, 0, 0.15);
  stream.elapsed = elapsed;
  const drivingSelf = frame.watch === room.self && page === "race";
  const axis = drivingSelf
    ? clamp(Number(input.right) - Number(input.left) + (input.axis || 0), -1, 1)
    : 0;
  const brake = drivingSelf && input.brake;
  const boost = drivingSelf && input.boost;
  if (frame.watch === room.self) {
    const changed =
      brake !== lastSent.brake ||
      boost !== lastSent.boost ||
      Math.abs(axis - lastSent.axis) > 0.01;
    if (
      (changed && now - lastInput >= 1000 / 60) ||
      now - lastInput >= 60
    ) {
      lastInput = now;
      lastSent = { axis, brake, boost };
      sendRoom({ type: "input", axis, brake, boost });
    }
  }
  const current = frame.board.find((d) => d.id === frame.watch)!;
  const snap =
    syncedWatch !== frame.watch ||
    r.crashes !== frame.details.crashes ||
    r.status !== current.status ||
    current.status !== "running" ||
    frame.details.recover > 0;
  if (snap) {
    syncedWatch = frame.watch;
    r.d = current.d;
    r.x = current.x;
    r.vx = current.vx;
    r.v = current.v;
    r.time = current.time;
  } else {
    const srvTime = current.time + elapsed;
    const srvD = current.d + current.v * elapsed;
    const srvV = current.v;
    const srvVx = current.vx;
    const srvX = clamp(current.x + current.vx * elapsed, -7.65, r.edgeAt(srvD));
    if (drivingSelf) {
      const max = (speed[r.car] - (boost ? 0 : 25)) / 3.6;
      const accel = brake
        ? -17
        : r.v > max
          ? -4
          : (boost ? 12 : 9) - r.v * 0.084;
      r.v = clamp(r.v + accel * stepDt, 0, speed[r.car] / 3.6);
      r.vx +=
        (axis * Math.min(r.v * 0.52, handling[r.car]) - r.vx) *
        stepDt *
        response[r.car];
      if (r.v < 0.01) r.vx = 0;
      r.x = clamp(r.x + r.vx * stepDt, -7.65, r.edgeAt(r.d));
      r.d += r.v * stepDt;
      r.time += stepDt;
      if (Math.abs(srvD - r.d) > 8) {
        r.d = srvD;
        r.v = srvV;
        r.time = srvTime;
      } else {
        const kD = 1 - Math.exp(-8 * stepDt);
        r.d += (srvD - r.d) * kD;
        r.v += (srvV - r.v) * kD;
        r.time += (srvTime - r.time) * kD;
      }
      if (Math.abs(srvX - r.x) > 2.5) {
        r.x = srvX;
        r.vx = srvVx;
      } else {
        const kX = 1 - Math.exp(-10 * stepDt);
        r.x += (srvX - r.x) * kX;
        r.vx += (srvVx - r.vx) * kX;
      }
    } else {
      const k = 1 - Math.exp(-18 * stepDt);
      r.d = Math.abs(srvD - r.d) > 12 ? srvD : r.d + (srvD - r.d) * k;
      r.x = Math.abs(srvX - r.x) > 4 ? srvX : r.x + (srvX - r.x) * k;
      r.v += (srvV - r.v) * k;
      r.vx += (srvVx - r.vx) * k;
      r.time =
        Math.abs(srvTime - r.time) > 0.5
          ? srvTime
          : r.time + (srvTime - r.time) * k;
    }
  }
  Object.assign(r, frame.details);
  if (drivingSelf && current.status === "running" && frame.details.recover <= 0) {
    r.steer = axis;
    r.braking = brake;
  }
  r.status = current.status;
  r.passes = current.passes;
  r.near = current.near;
  r.impact = current.impact;
  const activeSlots = new Set<number>();
  const dtTraffic = r.time - current.time;
  for (const [
    i,
    kind,
    shade,
    d,
    x,
    v,
    lane,
    from,
    change,
    length,
  ] of frame.traffic) {
    activeSlots.add(i);
    const car = r.traffic[i];
    const smoothX =
      car.active &&
      car.kind === kind &&
      car.shade === shade &&
      Math.abs(x - car.x) < 2.5
        ? car.x + (x - car.x) * (1 - Math.exp(-22 * stepDt))
        : x;
    Object.assign(car, {
      active: true,
      kind,
      shade,
      d: d + v * dtTraffic,
      x: smoothX,
      v,
      lane,
      from,
      change,
      length,
    });
  }
  r.traffic.forEach((car, i) => {
    if (!activeSlots.has(i)) car.active = false;
  });
}
