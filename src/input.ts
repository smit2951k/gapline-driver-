import {
  clamp,
  controls,
  handling,
  response,
  type Race,
  type Input,
} from "./sim";
import { useGame, open, start, toggleView } from "./store";

const get = useGame.getState;
let drag: null | { x: number; origin: number; target: number } = null;
let mouseBrake = false,
  mouseGas = false,
  stick = 0,
  trigger = false,
  gas = false;
const combined: Input = { ...controls, axis: 0 };

// Reuse one sample for all the fixed steps in a frame.
export function driveInput(r: Race) {
  const aim = drag
    ? clamp(
        ((drag.target - r.x - r.vx / response[r.car]) * 5) / handling[r.car],
        -1,
        1,
      )
    : stick;
  combined.left = controls.left;
  combined.right = controls.right;
  combined.axis =
    controls.left || controls.right
      ? 0
      : clamp(aim * get().save.sensitivity, -1, 1);
  combined.brake = controls.brake || trigger || mouseBrake;
  combined.boost = controls.boost || gas || mouseGas;
  return combined;
}
function mouseDown(e: MouseEvent) {
  const { page, race } = get();
  if (page !== "race" || !race || (e.target as Element).closest("button"))
    return;
  if (e.button === 0) drag = { x: e.clientX, origin: race.x, target: race.x };
  if (e.button === 2) mouseBrake = true;
  if (e.button === 1) mouseGas = true;
  e.preventDefault();
}
function mouseMove(e: MouseEvent) {
  if (drag)
    drag.target = clamp(
      drag.origin + ((e.clientX - drag.x) * 24) / innerWidth,
      -7.65,
      7.65,
    );
}
function mouseUp(e: MouseEvent) {
  if (e.button === 0) drag = null;
  if (e.button === 2) mouseBrake = false;
  if (e.button === 1) mouseGas = false;
}
function context(e: MouseEvent) {
  if (get().page === "race") e.preventDefault();
}
function navigate(direction: number) {
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("button:enabled"),
  ).filter((b) => b.offsetWidth);
  if (!buttons.length) return;
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const target = buttons[(index + direction + buttons.length) % buttons.length];
  target.focus();
  target.scrollIntoView({ block: "nearest" });
}
function activate() {
  const { page } = get();
  const button = document.activeElement;
  if (button instanceof HTMLButtonElement) button.click();
  else if (page === "home" || page === "result") start();
  else if (page === "paused") open("race");
  else
    document
      .querySelector<HTMLButtonElement>(
        "section .action:enabled,section .row:enabled,section button",
      )
      ?.click();
}
export function connectControllers() {
  const reset = () => {
    drag = null;
    mouseBrake = mouseGas = trigger = gas = false;
    stick = 0;
  };
  const unsubscribe = useGame.subscribe((state, prev) => {
    if (state.page !== prev.page || state.race !== prev.race) reset();
    if (state.page !== prev.page) document.body.classList.remove("pad");
  });
  let frame = 0,
    prior = 0,
    connected = false;
  function poll() {
    frame = 0;
    if (document.hidden) {
      frame = requestAnimationFrame(poll);
      return;
    }
    const pad = navigator
      .getGamepads?.()
      .find((p) => p && p.connected && p.mapping === "standard");
    if (!pad) {
      if (connected) {
        reset();
        if (get().page === "race") open("paused");
      }
      prior = 0;
      connected = false;
      return;
    }
    frame = requestAnimationFrame(poll);
    connected = true;
    let bits = 0;
    for (let i = 0; i < pad.buttons.length; i++)
      if (pad.buttons[i].pressed) bits |= 1 << i;
    const pressed = bits & ~prior;
    prior = bits;
    const hit = (i: number) => (pressed & (1 << i)) !== 0;
    const { page, race } = get();
    if (hit(3) && race) {
      start();
      return;
    }
    if (hit(9)) {
      if (page === "race") open("paused");
      else if (page === "paused") open("race");
      else if (page === "home" || page === "result") start();
      return;
    }
    if (page === "race") {
      if (hit(2)) toggleView();
      if (hit(1)) {
        open("paused");
        return;
      }
      const axis = pad.axes[0] ?? 0;
      stick =
        bits & (1 << 14)
          ? -1
          : bits & (1 << 15)
            ? 1
            : Math.sign(axis) * clamp((Math.abs(axis) - 0.12) / 0.88, 0, 1);
      trigger = pad.buttons[6]?.value > 0.15;
      gas = pad.buttons[7]?.value > 0.15;
      return;
    }
    if (!pressed) return;
    document.body.classList.add("pad");
    if (hit(1)) {
      open(
        page === "paused"
          ? "race"
          : page === "Settings" && race
            ? "paused"
            : "home",
      );
      return;
    }
    if (page === "Garage" && (hit(4) || hit(5))) {
      document
        .querySelector<HTMLButtonElement>(
          hit(4)
            ? ".preview button:first-of-type"
            : ".preview button:last-of-type",
        )
        ?.click();
    } else if (hit(0)) activate();
    else if (hit(12) || hit(14) || hit(13) || hit(15))
      navigate(hit(12) || hit(14) ? -1 : 1);
  }
  function watch() {
    if (!frame) frame = requestAnimationFrame(poll);
  }
  window.addEventListener("gamepadconnected", watch);
  watch();
  window.addEventListener("mousedown", mouseDown);
  window.addEventListener("mousemove", mouseMove);
  window.addEventListener("mouseup", mouseUp);
  window.addEventListener("contextmenu", context);
  return () => {
    unsubscribe();
    cancelAnimationFrame(frame);
    window.removeEventListener("gamepadconnected", watch);
    window.removeEventListener("mousedown", mouseDown);
    window.removeEventListener("mousemove", mouseMove);
    window.removeEventListener("mouseup", mouseUp);
    window.removeEventListener("contextmenu", context);
  };
}
