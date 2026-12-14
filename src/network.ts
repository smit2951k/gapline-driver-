import {
  Race,
  advanceMotion,
  clamp,
  type Input,
  type MotionState,
} from "./sim";
import { useGame, update, clearControls } from "./store";
import type { Frame, Reply, Room } from "./protocol";

const get = useGame.getState,
  set = useGame.setState;
type PendingInput = {
  seq: number;
  at: number;
  axis: number;
  brake: boolean;
  boost: boolean;
};
let socket: WebSocket | undefined;
let lastInput = 0,
  stamp = 0,
  syncedWatch = 0,
  seq = 0,
  packetDirty = false;
let lastSent = { axis: 0, brake: false, boost: false };
let pending: PendingInput[] = [];
let authTarget: MotionState & { time: number } = {
  car: 0,
  d: 0,
  x: 2,
  v: 0,
  vx: 0,
  steer: 0,
  braking: false,
  time: 0,
};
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
  seq = 0;
  packetDirty = false;
  pending = [];
  lastSent = { axis: 0, brake: false, boost: false };
  clearControls();
}
export function leaveRoom(error?: string, connectionLost = false) {
  const old = socket;
  socket = undefined;
  old?.close();
  resetStream();
  set({
    page: error ? "Multiplayer" : get().page === "home" ? "home" : "Game Modes",
    race: null,
    ready: false,
    room: undefined,
    connecting: false,
    connectionError: error,
    connectionLost,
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
  set({ connecting: true, connectionLost: false, connectionError: undefined });
  let ws: WebSocket;
  try {
    ws = new WebSocket(getRoomServerUrl());
  } catch {
    return leaveRoom("Check the multiplayer server address.");
  }
  socket = ws;
  const timeout = setTimeout(() => {
    if (socket === ws && get().connecting)
      leaveRoom("The room server did not respond.", true);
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
        true,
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
    packetDirty = true;
    const ack = msg.ack ?? 0;
    if (ack > 0 && pending.length) {
      pending = pending.filter((p) => p.seq > ack);
    }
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
function replayMotion(
  r: Race,
  base: { d: number; x: number; v: number; vx: number; time: number },
  inputs: PendingInput[],
  now: number,
  fallback: { axis: number; brake: boolean; boost: boolean },
) {
  const s: MotionState & { time: number } = {
    car: r.car,
    d: base.d,
    x: base.x,
    v: base.v,
    vx: base.vx,
    steer: 0,
    braking: false,
    time: base.time,
  };
  if (inputs.length === 0) {
    const dt = clamp((now - stamp) / 1000, 0, 0.15);
    if (dt > 0) {
      advanceMotion(
        s,
        {
          left: false,
          right: false,
          axis: fallback.axis,
          brake: fallback.brake,
          boost: fallback.boost,
        },
        dt,
        r.edgeAt(s.d),
      );
      s.time += dt;
    }
    return s;
  }
  const total = Math.min(0.45, Math.max(0, (now - inputs[0].at) / 1000));
  let cursor = now - total * 1000;
  for (let i = 0; i < inputs.length; i++) {
    const p = inputs[i];
    const until = i + 1 < inputs.length ? inputs[i + 1].at : now;
    let rem = Math.max(0, (until - Math.max(cursor, p.at)) / 1000);
    cursor = Math.max(cursor, until);
    const cmd: Input = {
      left: false,
      right: false,
      axis: p.axis,
      brake: p.brake,
      boost: p.boost,
    };
    while (rem > 0) {
      const h = Math.min(rem, 1 / 60);
      advanceMotion(s, cmd, h, r.edgeAt(s.d));
      s.time += h;
      rem -= h;
    }
  }
  return s;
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
    if ((changed && now - lastInput >= 1000 / 60) || now - lastInput >= 45) {
      lastInput = now;
      lastSent = { axis, brake, boost };
      const id = ++seq;
      pending.push({ seq: id, at: now, axis, brake, boost });
      if (pending.length > 40) pending.shift();
      sendRoom({ type: "input", seq: id, axis, brake, boost });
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
    packetDirty = false;
    if (r.crashes !== frame.details.crashes || current.status !== "running")
      pending = [];
    r.d = current.d;
    r.x = current.x;
    r.vx = current.vx;
    r.v = current.v;
    r.time = current.time;
    Object.assign(authTarget, {
      car: r.car,
      d: current.d,
      x: current.x,
      vx: current.vx,
      v: current.v,
      time: current.time,
    });
  } else if (drivingSelf) {
    if (packetDirty) {
      authTarget = replayMotion(r, current, pending, now, lastSent);
      packetDirty = false;
    } else {
      advanceMotion(
        authTarget,
        { left: false, right: false, axis, brake, boost },
        stepDt,
        r.edgeAt(authTarget.d),
      );
      authTarget.time += stepDt;
    }
    advanceMotion(
      r,
      { left: false, right: false, axis, brake, boost },
      stepDt,
      r.edgeAt(r.d),
    );
    r.time += stepDt;
    if (Math.abs(authTarget.d - r.d) > 25 || Math.abs(authTarget.x - r.x) > 4) {
      r.d = authTarget.d;
      r.v = authTarget.v;
      r.x = authTarget.x;
      r.vx = authTarget.vx;
      r.time = authTarget.time;
    } else {
      const kD = 1 - Math.exp(-5 * stepDt);
      const kX = 1 - Math.exp(-7 * stepDt);
      r.d += (authTarget.d - r.d) * kD;
      r.v += (authTarget.v - r.v) * kD;
      r.time += (authTarget.time - r.time) * kD;
      r.x += (authTarget.x - r.x) * kX;
      r.vx += (authTarget.vx - r.vx) * kX;
    }
  } else {
    const srvTime = current.time + elapsed;
    const srvD = current.d + current.v * elapsed;
    const srvX = clamp(current.x + current.vx * elapsed, -7.65, r.edgeAt(srvD));
    const k = 1 - Math.exp(-18 * stepDt);
    r.d = Math.abs(srvD - r.d) > 12 ? srvD : r.d + (srvD - r.d) * k;
    r.x = Math.abs(srvX - r.x) > 4 ? srvX : r.x + (srvX - r.x) * k;
    r.v += (current.v - r.v) * k;
    r.vx += (current.vx - r.vx) * k;
    r.time =
      Math.abs(srvTime - r.time) > 0.5
        ? srvTime
        : r.time + (srvTime - r.time) * k;
  }
  Object.assign(r, frame.details);
  if (
    drivingSelf &&
    current.status === "running" &&
    frame.details.recover <= 0
  ) {
    r.steer = axis;
    r.braking = brake;
  }
  r.status = current.status;
  r.passes = current.passes;
  r.near = current.near;
  r.impact = current.impact;
  const activeSlots = new Set<number>();
  const dtTraffic = r.time - current.time;
  const kTrafficD = 1 - Math.exp(-16 * stepDt);
  const kTrafficX = 1 - Math.exp(-22 * stepDt);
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
    const srvD = d + v * dtTraffic;
    const sameCar = car.active && car.kind === kind && car.shade === shade;
    const nextD =
      sameCar && Math.abs(srvD - car.d) < 6
        ? car.d + car.v * stepDt + (srvD - (car.d + car.v * stepDt)) * kTrafficD
        : srvD;
    const nextX =
      sameCar && Math.abs(x - car.x) < 2.5
        ? car.x + (x - car.x) * kTrafficX
        : x;
    Object.assign(car, {
      active: true,
      kind,
      shade,
      d: nextD,
      x: nextX,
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
