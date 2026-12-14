import { Home, Panel } from "./Menu";
import { LiveBoard } from "./Online";
import { stream, leaveRoom } from "./network";

import { connectControllers } from "./input";

import { createRoot } from "react-dom/client";
import {
  Component,
  type ReactNode,
  lazy,
  memo,
  Suspense,
  useEffect,
  useState,
} from "react";
import {
  Play,
  Flag,
  Settings,
  Trophy,
  Pause,
  Camera,
  RotateCcw,
  Medal,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  House,
  Video,
  TriangleAlert,
  Zap,
  X,
} from "lucide-react";
import {
  useGame,
  open,
  start,
  nextRace,
  replay,
  exitReplay,
  toggleView,
  clearControls,
  format,
  time,
} from "./store";
import { controls, paint, names, type Race } from "./sim";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/commissioner/latin-500.css";
import "@fontsource/commissioner/latin-700.css";
import "@fontsource/red-hat-mono/latin-600.css";

import "./style.css";
const World = lazy(() => import("./World"));
const get = useGame.getState;
function keys(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement && e.code !== "Escape") return;
  const down = e.type === "keydown";
  const { page } = get();
  const bind: Record<string, keyof typeof controls> = {
    KeyA: "left",
    KeyD: "right",
    KeyW: "boost",
    KeyS: "brake",
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "boost",
    ArrowDown: "brake",
    Space: "brake",
  };
  const control = bind[e.code];
  if (control && page === "race") {
    e.preventDefault();
    controls[control] = down;
    return;
  }
  if (!down || e.repeat) return;
  if (e.code === "Escape" || e.code === "KeyP") {
    if (page === "race") open("paused");
    else if (page === "paused") open("race");
    else if (e.code === "Escape")
      open(page === "Settings" && get().race ? "paused" : "home");
  }
  if (page === "race" && e.code === "KeyC") toggleView();
  if (e.code === "KeyR" && get().race) start();
  if (e.code === "Enter" && !(e.target instanceof HTMLButtonElement)) {
    if (page === "home" || page === "result") start();
    if (page === "paused") open("race");
  }
}
window.addEventListener("keydown", keys);
window.addEventListener("keyup", keys);
function blur() {
  clearControls();
  if (get().page === "race" && !get().room) open("paused");
}
window.addEventListener("blur", blur);
function visibilityChange() {
  if (document.hidden) blur();
}
document.addEventListener("visibilitychange", visibilityChange);
const Touch = memo(function Touch() {
  return (
    <div className="touch">
      {(
        [
          ["left", ArrowLeft],
          ["right", ArrowRight],
          ["brake", ArrowDown],
          ["boost", ArrowUp],
        ] as const
      ).map(([key, Icon]) => (
        <button
          key={key}
          aria-label={key}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            controls[key] = true;
          }}
          onLostPointerCapture={() => (controls[key] = false)}
        >
          <Icon />
          {key === "brake" ? "Brake" : key === "boost" ? "Gas" : ""}
        </button>
      ))}
    </div>
  );
});
const RaceTools = memo(function RaceTools() {
  const online = useGame((s) => !!s.room);
  return (
    <div className="tools">
      <button aria-label="Switch camera" onClick={toggleView}>
        <Camera />
      </button>
      <button
        aria-label={online ? "Race menu" : "Pause"}
        onClick={() => open("paused")}
      >
        <Pause fill="currentColor" />
      </button>
    </div>
  );
});
function Hud({ r }: { r: Race }) {
  const { ready, save, room, replayOf } = useGame();
  const watching =
    room &&
    (stream.frame
      ? stream.frame.watch !== room.self
      : room.members.find((m) => m.id === room.self)?.passenger);
  const [, set] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const interval = setInterval(() => set((n) => n + 1), 60);
    return () => clearInterval(interval);
  }, [ready]);
  const speed = Math.round(r.v * 3.6);
  const trackLength = r.track.length;
  const trial = r.mode === "Time Trial";
  const split = r.checkpoints.length;
  const last = r.checkpoints.at(-1) ?? 0;
  const delta = last - (r.previous[split - 1] ?? last);
  return (
    <div className={"hud" + (save.cockpit ? " in-car" : "")}>
      {r.finite && (
        <div
          className="distance"
          role="progressbar"
          aria-label="Track progress"
          aria-valuemax={trackLength}
          aria-valuenow={Math.floor(r.d)}
        >
          <i style={{ transform: "scaleX(" + r.d / trackLength + ")" }} />
        </div>
      )}
      <div className="stats">
        <div className="points">
          <div>
            <small>Score</small>
            {format(r.score)}
          </div>
          <div className={"combo" + (r.combo ? " chain" : "")}>
            <small>Combo</small>×{r.combo || 1}
            <i
              style={{ transform: "scaleX(" + Math.max(0, r.chain / 4) + ")" }}
            />
          </div>
        </div>
        <div className="timing">
          <div>
            <small>Time</small>
            {time(r.time)}
          </div>
          <div>
            <small>{r.finite ? "Remaining" : "Distance"}</small>
            {(Math.max(0, r.finite ? trackLength - r.d : r.d) / 1000).toFixed(
              2,
            )}{" "}
            km
          </div>
        </div>
      </div>
      <RaceTools />
      {trial && (
        <div className="target">
          <small>{r.ghost ? "Ghost" : "Best"}</small>
          {r.previous.length ? time(r.previous.at(-1)!) : "--:--.--"}
        </div>
      )}
      {replayOf && (
        <button className="stop-replay" onClick={exitReplay}>
          <X />
          Exit replay
        </button>
      )}
      {save.cockpit ? (
        <div className="dash">
          <span className="tach">
            <i
              style={{
                width:
                  (r.v >= 60 ? Math.min(1, (r.v - 60) / 19) : (r.v % 12) / 12) *
                    80 +
                  20 +
                  "%",
              }}
            />
          </span>
          <div>
            {speed} <small>km/h</small>
            <em className="gear">D{1 + Math.min(5, Math.floor(r.v / 12))}</em>
          </div>
        </div>
      ) : (
        <div className="speed">
          {speed}
          <small>km/h</small>
          <div>
            <i style={{ width: speed / 2.85 + "%" }} />
          </div>
        </div>
      )}
      {trial && split > 0 && r.time - last < 2.5 ? (
        <div className="notice split">
          Split {split}/6 • {time(last)}{" "}
          {r.previous.length > 0 && (
            <strong className={delta <= 0 ? "ahead" : "behind"}>
              {delta > 0 ? "+" : ""}
              {delta.toFixed(2)} s
            </strong>
          )}
        </div>
      ) : r.notice > 0 ? (
        <div className="notice">
          {r.message.startsWith("Near") && <Zap />}
          {r.message}
        </div>
      ) : r.finite && trackLength - r.d <= 400 ? (
        <div className="notice">
          <Flag />
          Finish in {Math.ceil(trackLength - r.d)} m
        </div>
      ) : null}
      {(!ready || r.status === "count" || r.time < 0.6) && (
        <>
          <div className="grid-label">
            <Flag />
            {r.track.name}
            <span>{names[r.car]}</span>
          </div>
          <div
            className={"count" + (r.status === "running" ? " go" : "")}
            aria-live="polite"
          >
            {!ready ? (
              <small>Loading {r.track.name}</small>
            ) : room?.phase === "loading" ? (
              <small>Waiting for drivers</small>
            ) : r.status === "count" ? (
              Math.ceil(r.count)
            ) : (
              "GO!"
            )}
          </div>
        </>
      )}
      {room && <LiveBoard />}
      {!watching && !replayOf && (
        <>
          <div className="hints">
            <kbd>A</kbd>
            <kbd>D</kbd> Steer <kbd>W</kbd> Gas <kbd>S</kbd> Brake <kbd>C</kbd>{" "}
            Camera
          </div>
          <Touch />
        </>
      )}
    </div>
  );
}
function End({ r }: { r: Race }) {
  const { page, replayOf, room, save } = useGame();
  const paused = page === "paused",
    won = r.status === "won",
    trial = r.mode === "Time Trial";
  const prior = r.previous.at(-1);
  const medal =
    r.time < r.track.medals[0]
      ? "Gold"
      : r.time < r.track.medals[1]
        ? "Silver"
        : "Bronze";
  const record = save.records[r.id];
  if (paused)
    return (
      <div className="shade overlay">
        <section className="pause">
          <small>
            {room ? "Multiplayer" : replayOf ? "Replay" : r.mode} ·{" "}
            {r.track.name}
          </small>
          <div className="pause-title">
            <h2>{room ? "Live race" : "Paused"}</h2>
            {!room && <b>{time(r.time)}</b>}
          </div>
          {room && <p>The race continues while this menu is open.</p>}
          <button className="action" onClick={() => open("race")}>
            {room ? "Return to race" : "Resume"}
            <Play fill="currentColor" />
          </button>
          {!room &&
            (replayOf ? (
              <button className="secondary" onClick={exitReplay}>
                Exit replay <X />
              </button>
            ) : (
              <button className="secondary" onClick={start}>
                Restart
                <RotateCcw />
              </button>
            ))}
          <button className="secondary" onClick={() => open("Settings")}>
            Settings
            <Settings />
          </button>
          <button
            className="back"
            onClick={() => (room ? leaveRoom() : open("home"))}
          >
            {room ? "Leave room" : "Main menu"}
            <House />
          </button>
        </section>
      </div>
    );
  return (
    <div className="shade overlay">
      <section className={"result " + (won ? "won" : "lost")}>
        <small className="eyebrow">
          {won ? <Flag /> : <TriangleAlert />}
          {r.track.name} · {r.mode}
        </small>
        <h2>{won ? "Finish!" : "Crashed"}</h2>
        <div className="outcome">
          {won ? (
            <>
              <Medal />
              {medal} medal · +2,000 finish bonus
            </>
          ) : r.impact === "Barrier" ? (
            "You hit the guardrail."
          ) : (
            "You hit traffic."
          )}
        </div>
        <div className="numbers">
          <div>
            <small>{won ? "Finish time" : "Time"}</small>
            <b>{time(r.time)}</b>
          </div>
          <div>
            <small>Final score</small>
            <b>{format(r.score)}</b>
          </div>
          <div>
            <small>Distance</small>
            <b>{format(Math.floor(r.d))} m</b>
          </div>
          <div>
            <small>Overtakes</small>
            <b>{r.passes}</b>
          </div>
          <div>
            <small>Near misses</small>
            <b>{r.near}</b>
          </div>
          <div>
            <small>Best combo</small>
            <b>×{r.bestCombo}</b>
          </div>
        </div>
        <div className="row">
          <span>Top speed</span>
          <b>{Math.round(r.top * 3.6)} km/h</b>
        </div>
        {trial && (
          <div className="row">
            <span>{r.checkpoints.length} / 6 splits</span>
            <b>{prior ? time(prior) + " PB" : "No previous time"}</b>
          </div>
        )}
        {trial && won && prior && (
          <div className="row">
            Difference{" "}
            <b>
              {r.time > prior ? "+" : ""}
              {(r.time - prior).toFixed(2)} s
            </b>
          </div>
        )}
        <div className="reward">
          <span>
            <Trophy />
            {r.improved
              ? trial
                ? "New best time"
                : "Personal best"
              : trial
                ? prior
                  ? "Best " + time(prior)
                  : "No finish yet"
                : "Best " + format(r.finite ? record.best : record.endless)}
          </span>
          <b>+{format(r.score)} XP</b>
        </div>
        <div className="end-actions">
          <button className="action" onClick={won ? nextRace : start}>
            {won ? "Next race" : "Retry"}
            {won ? <ArrowRight /> : <RotateCcw />}
          </button>
          {won && (
            <>
              <button className="secondary" onClick={replay}>
                <Video />
                Replay
              </button>
              <button className="secondary" onClick={start}>
                <RotateCcw />
                Race again
              </button>
            </>
          )}
        </div>
        <button className="back" onClick={() => open("home")}>
          <House />
          Main menu
        </button>
      </section>
    </div>
  );
}
function App() {
  useEffect(connectControllers, []);
  const { page, race, save, offline, room } = useGame();
  const subject = room?.members.find(
    (m) => m.id === (stream.frame?.watch ?? room.self),
  );
  return (
    <>
      {race ? (
        <>
          <Suspense>
            <World
              race={race}
              color={paint[subject?.color ?? save.colors[race.car]]}
              id={race.car}
            />
          </Suspense>
          {page === "Settings" ? (
            <Panel />
          ) : page === "race" ? (
            <Hud r={race} />
          ) : (
            <End r={race} />
          )}
        </>
      ) : page === "home" ? (
        <Home />
      ) : (
        <Panel />
      )}
      {offline && <div role="alert">Local saves unavailable</div>}
    </>
  );
}
class GraphicsRecovery extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  handleLoss = () => {
    this.setState({ failed: true });
    this.stop();
  };
  stop() {
    if (get().room) leaveRoom();
    open("home");
  }
  componentDidCatch() {
    this.stop();
  }
  componentDidMount() {
    document.addEventListener("webglcontextlost", this.handleLoss, true);
  }
  componentWillUnmount() {
    document.removeEventListener("webglcontextlost", this.handleLoss, true);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="shade">
        <section>
          <h2>3D unavailable</h2>
          <p>
            The game could not render the scene. Check your connection and WebGL
            2 support. If this keeps happening, restart the browser with
            graphics acceleration enabled.
          </p>
          <button
            className="action"
            onClick={() => {
              open("home");
              this.setState({ failed: false });
            }}
          >
            Main menu
          </button>
          <button className="back" onClick={() => location.reload()}>
            Reload game
          </button>
        </section>
      </div>
    );
  }
}
const root = createRoot(document.getElementById("root")!);
root.render(
  <GraphicsRecovery>
    <App />
  </GraphicsRecovery>,
);
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    root.unmount();
    window.removeEventListener("keydown", keys);
    window.removeEventListener("keyup", keys);
    window.removeEventListener("blur", blur);
    document.removeEventListener("visibilitychange", visibilityChange);
  });
