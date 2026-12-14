import type { Room } from "./protocol";
import { create } from "zustand";
import { courseIds, tracks, type TrackId } from "./tracks";
import { Race, controls, type Ghost, type Mode } from "./sim";
type Records = {
  distance?: number;
  best: number;
  endless: number;
  time: number;
  trial: number[];
  ghost?: Ghost;
};
const blank = (): Records => ({ best: 0, endless: 0, time: 0, trial: [] });
type Save = {
  volume: number;
  sensitivity: number;
  sound: boolean;
  car: number;
  colors: number[];
  xp: number;
  track: TrackId;
  records: Record<TrackId, Records>;
  showGhost: boolean;
  motion: boolean;
  quality: "Auto" | "High" | "Low";
  cockpit: boolean;
};
type Screen =
  | "home"
  | "Game Modes"
  | "Garage"
  | "Multiplayer"
  | "Settings"
  | "Controls"
  | "race"
  | "paused"
  | "result";
type Game = {
  replayOf?: Race;
  room?: Room;
  connectionError?: string;
  connectionLost?: boolean;
  connecting?: boolean;
  page: Screen;
  save: Save;
  mode: Mode;
  race: Race | null;
  loaded: boolean;
  ready: boolean;
  offline: boolean;
};
const defaults: Save = {
  volume: 1,
  sensitivity: 1,
  sound: true,
  car: 0,
  colors: [0, 1, 2, 3, 4, 5, 6, 2, 1, 4],
  xp: 0,
  track: "valley",
  records: Object.fromEntries(courseIds.map((id) => [id, blank()])),
  showGhost: true,
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  quality: "Auto",
  cockpit: false,
};
export const useGame = create<Game>(() => ({
  page: "home",
  save: defaults,
  mode: "Quick Race",
  race: null,
  loaded: false,
  ready: false,
  offline: false,
}));
const set = useGame.setState,
  get = useGame.getState;
let db: IDBDatabase;
function failed() {
  set({ loaded: true, offline: true });
}
try {
  const req = indexedDB.open("gapline", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("profiles");
  req.onerror = failed;
  req.onblocked = failed;
  req.onsuccess = () => {
    db = req.result;
    const read = db
      .transaction("profiles")
      .objectStore("profiles")
      .get("driver");
    read.onsuccess = () => {
      const {
        best = 0,
        endless = 0,
        time = 0,
        trial = [],
        records,
        track,
        ...profile
      } = read.result ?? {};
      set({
        loaded: true,
        save: {
          ...defaults,
          ...profile,
          track: Object.hasOwn(tracks, track) ? track : "valley",
          records: {
            ...defaults.records,
            ...(records ?? { valley: { best, endless, time, trial } }),
          },
          colors: defaults.colors.map(
            (fallback, i) => read.result?.colors?.[i] ?? fallback,
          ),
        },
      });
    };
    read.onerror = failed;
  };
} catch {
  failed();
}
export function update(patch: Partial<Save>) {
  const save = { ...get().save, ...patch };
  set({ save });
  try {
    const tx = db.transaction("profiles", "readwrite");
    tx.onabort = failed;
    tx.objectStore("profiles").put(save, "driver");
    // Start the commit before a quick reload can abort the active transaction.
    tx.commit?.();
  } catch {
    failed();
  }
}
export function resetPreferences() {
  const { sound, volume, sensitivity, quality, cockpit, motion, showGhost } =
    defaults;
  update({ sound, volume, sensitivity, quality, cockpit, motion, showGhost });
}
export function clearControls() {
  controls.brake = controls.boost = controls.left = controls.right = false;
}
export function open(page: Screen) {
  clearControls();
  set(
    page === "home"
      ? { page, race: null, ready: false, replayOf: undefined }
      : { page },
  );
}
export function start() {
  if (!get().loaded || get().room) return;
  clearControls();
  const { save, page } = get();
  const mode = page === "home" ? "Quick Race" : get().mode;
  const race = new Race(mode, save.car, save.track);
  if (race.finite) race.inputs = [];
  if (mode === "Time Trial") {
    const records = save.records[save.track];
    race.previous = records.trial;
    if (save.showGhost) race.ghost = records.ghost;
  }
  set({
    page: "race",
    mode,
    replayOf: undefined,
    race,
    ready: false,
  });
}
export function nextRace() {
  const { save } = get();
  update({
    track: courseIds[(courseIds.indexOf(save.track) + 1) % courseIds.length],
  });
  start();
}
export function replay() {
  const { race } = get();
  if (race?.status !== "won" || !race.inputs) return;
  const copy = new Race(race.mode, race.car, race.id);
  copy.playback = race.inputs;
  copy.previous = race.previous;
  clearControls();
  set({ page: "race", race: copy, replayOf: race, ready: false });
}
export function exitReplay() {
  const { replayOf } = get();
  if (!replayOf) return;
  clearControls();
  set({ race: replayOf, page: "result", replayOf: undefined });
}
export function result() {
  const { race: r, save, page } = get();
  if (!r || page !== "race") return;
  if (get().replayOf) return exitReplay();
  const record = { ...save.records[r.id] };
  record.distance = Math.max(record.distance || 0, Math.floor(r.d));
  if (r.mode === "Time Trial") {
    r.improved =
      r.status === "won" &&
      (!record.trial.length || r.time < record.trial.at(-1)!);
    if (r.improved) {
      record.trial = [...r.checkpoints];
      record.ghost = { car: r.car, path: new Float32Array(r.recording) };
    }
  } else {
    const key = r.finite ? "best" : "endless";
    r.improved = r.score > record[key];
    if (r.improved) record[key] = r.score;
    if (r.status === "won")
      record.time = Math.min(record.time || Infinity, r.time);
  }
  open("result");
  update({
    xp: save.xp + r.score,
    records: { ...save.records, [r.id]: record },
  });
}
export function toggleView() {
  update({ cockpit: !get().save.cockpit });
}
export function time(t: number) {
  t = Math.round(t * 100) / 100;
  return (
    Math.floor(t / 60)
      .toString()
      .padStart(2, "0") +
    ":" +
    (t % 60).toFixed(2).padStart(5, "0")
  );
}
export function format(n: number) {
  return n.toLocaleString("en-US");
}
