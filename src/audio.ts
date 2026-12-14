import { Howl, Howler } from "howler";
import type { Race } from "./sim";
import { useGame } from "./store";
const clip = (name: string, volume: number, loop = false) =>
  new Howl({ src: ["/" + name + ".wav"], volume, loop });
const engine = clip("motor", 0.16, true),
  wind = clip("wind", 0, true),
  brake = clip("brake", 0, true);
const pass = clip("pass", 0.5),
  hit = clip("hit", 0.56),
  beep = clip("beep", 0.46),
  finish = clip("finish", 0.65);
let count = 4,
  passes = 0,
  crashes = 0;
Howler.volume(useGame.getState().save.volume);
Howler.mute(!useGame.getState().save.sound);
useGame.subscribe(({ save, page, race }, prev) => {
  Howler.mute(!save.sound);
  if (save.volume !== prev.save.volume) Howler.volume(save.volume);
  if (page !== "race") {
    for (const h of [engine, wind, brake]) h.stop();
    if (page === "result" && prev.page === "race")
      (race?.status === "won" ? finish : hit).play();
  } else if (race !== prev.race) {
    count = 4;
    passes = 0;
    crashes = 0;
    hit.stop();
    finish.stop();
  }
});
export function audio(r: Race) {
  if (!useGame.getState().save.sound) return;
  for (const h of [engine, wind, brake])
    if (!h.playing() && h.state() === "loaded") h.play();
  const stage = Math.max(0, Math.ceil(r.count));
  if (count !== stage) {
    beep.rate(stage ? 1 : 1.6);
    beep.play();
    count = stage;
  }
  if (passes !== r.passes) {
    passes = r.passes;
    pass.play();
  }
  if (crashes !== r.crashes) {
    crashes = r.crashes;
    if (crashes > 0) hit.play();
  }
  const gear = Math.min(4, Math.floor(r.v / 12));
  engine.rate(0.69 + r.v * 0.023 + (r.v - 12 * gear) * 0.041);
  engine.volume(0.12 + r.v * 0.0026);
  wind.volume(r.v * 0.0045);
  brake.volume(
    r.braking && r.v > 12
      ? 0.19
      : Math.abs(r.vx) > 0.8 * r.v && r.v > 5
        ? 0.08
        : 0,
  );
}
