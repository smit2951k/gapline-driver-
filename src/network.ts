import { Race, clamp, type Input } from "./sim";
import { useGame, update, clearControls } from "./store";
import type { Frame, Reply, Room } from "./protocol";

const get = useGame.getState,
  set = useGame.setState;
let socket: WebSocket | undefined;
let lastInput = 0,
  stamp = 0,
  previous: Frame | undefined;
export const stream: { frame?: Frame } = {};
export function sendRoom(message: object) {
  if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify(message));
}
function resetStream() {
  previous = stream.frame = undefined;
  lastInput = 0;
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
    previous = old?.watch === msg.watch ? old : undefined;
    stream.frame = msg;
    stamp = performance.now();
    if (!previous) {
      const { race, room } = get();
      const driver = room?.members.find((m) => m.id === msg.watch);
      if (driver && race) {
        race.car = driver.car;
        set({ room: { ...room! } });
      }
    }
  };
}
export function raceOnline(r: Race, input: Input) {
  const frame = stream.frame;
  const { room, page } = get();
  if (!frame || !room) return;
  const now = performance.now();
  if (frame.watch === room.self && now - lastInput >= 1000 / 50) {
    lastInput = now;
    const axis = Number(input.right) - Number(input.left) + (input.axis || 0);
    sendRoom({
      type: "input",
      axis: page === "race" ? axis : 0,
      brake: page === "race" && input.brake,
      boost: page === "race" && input.boost,
    });
  }
  const current = frame.board.find((d) => d.id === frame.watch)!;
  const before = previous?.board.find((d) => d.id === frame.watch) ?? current;
  const t = clamp((now - stamp) * 0.03, 0, 1);
  Object.assign(r, frame.details);
  r.status = current.status;
  r.passes = current.passes;
  r.near = current.near;
  for (const k of ["d", "x", "vx", "v", "time"] as const)
    r[k] = before[k] + (current[k] - before[k]) * t;
  for (const car of r.traffic) car.active = false;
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
    Object.assign(r.traffic[i], {
      active: true,
      kind,
      shade,
      d: d - v * (current.time - r.time),
      x,
      v,
      lane,
      from,
      change,
      length,
    });
  }
}
