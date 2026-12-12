import { Multiplayer, LiveBoard } from "./Online";
import { stream, leaveRoom } from "./network";
import { Users } from "lucide-react";
import { connectControllers } from "./input";
import { tracks, km, courseIds, regions, center, artPosition } from "./tracks";
import { createRoot } from "react-dom/client";
import {
  Component,
  type ReactNode,
  lazy,
  memo,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Play,
  CarFront,
  Flag,
  Settings,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ChevronsRight,
  ChevronRight,
  ChevronLeft,
  Keyboard,
  Trophy,
  Timer,
  Pause,
  Camera,
  ArrowLeft,
  RotateCcw,
  Check,
  Lock,
  Medal,
  Infinity as Infinite,
  MapPin,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Gamepad2,
} from "lucide-react";
import gsap from "gsap";
import {
  useGame,
  open,
  start,
  update,
  toggleView,
  clearControls,
  format,
  time,
} from "./store";
import {
  controls,
  names,
  paint,
  speed,
  unlock,
  handling,
  type Race,
} from "./sim";
import "@fontsource/orbitron/latin-900.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-800.css";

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
    else if (e.code === "Escape") open("home");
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
function Tools() {
  const { sound } = useGame((s) => s.save);
  const [full, set] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const f = () => set(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  return (
    <div className="tools">
      <button
        aria-label={sound ? "Mute" : "Enable sound"}
        onClick={() => update({ sound: !sound })}
      >
        {sound ? <Volume2 /> : <VolumeX />}
      </button>
      {document.fullscreenEnabled && (
        <button
          aria-label={full ? "Exit fullscreen" : "Fullscreen"}
          onClick={() =>
            full
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
          }
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      )}
    </div>
  );
}
function Home() {
  const { mode, loaded, save } = useGame();
  const record = save.records[save.track],
    track = tracks[save.track];
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!save.motion || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const ctx = gsap.context(() => {
      gsap.from(".option", {
        opacity: 0,
        x: -24,
        stagger: 0.045,
        duration: 0.24,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
      const moveX = gsap.quickTo(".art", "x", {
          duration: 0.54,
          ease: "power3.out",
        }),
        moveY = gsap.quickTo(".art", "y", {
          duration: 0.54,
          ease: "power3.out",
        });
      const move = (e: PointerEvent) => {
        if (e.pointerType === "mouse") {
          moveX((0.5 - e.clientX / innerWidth) * 14);
          moveY((0.5 - e.clientY / innerHeight) * 9);
        }
      };
      window.addEventListener("pointermove", move);
      return () => window.removeEventListener("pointermove", move);
    }, ref);
    return () => ctx.revert();
  }, [save.motion]);
  return (
    <div className="home" ref={ref}>
      <div className="art" />
      <Tools />
      <main>
        <h1>
          GAPLINE<span>Highway Rush</span>
        </h1>
        <p className="tag">Find the gap. Own the road.</p>
        <nav>
          {(
            [
              ["Play", Play],
              ["Garage", CarFront],
              ["Game Modes", Flag],
              ["Settings", Settings],
            ] as const
          ).map(([name, Icon], i) => (
            <button
              key={name}
              disabled={!loaded}
              className={"option " + (!i ? "primary" : "")}
              onClick={() => (name === "Play" ? start() : open(name))}
            >
              <Icon className="leading" fill={i ? "none" : "currentColor"} />
              {name}
              {!i ? <ChevronsRight /> : <ChevronRight />}
            </button>
          ))}
        </nav>
      </main>
      <footer>
        <button onClick={() => open("Controls")}>
          <Keyboard />
          Controls
        </button>
        <div>
          <Trophy />
          {mode === "Time Trial" ? "Best time" : "Best score"}
          <strong>
            {mode === "Time Trial"
              ? record.trial.length
                ? time(record.trial.at(-1)!)
                : "--:--.--"
              : format(mode === "Quick Race" ? record.best : record.endless)}
          </strong>
        </div>
      </footer>
      <button
        className="location"
        aria-label={"Change track and mode, " + track.name}
        onClick={() => open("Game Modes")}
      >
        <MapPin />
        <span>
          {track.name}
          <small>
            {mode} <i /> {mode !== "Endless Highway" ? km(track) : "Unlimited"}
          </small>
        </span>
        <ChevronRight />
      </button>
    </div>
  );
}
function CoursePicker() {
  const selected = useGame((s) => s.save.track);
  const [region, browse] = useState<number | null>(null);
  const list =
    region === null
      ? [selected, selected === "bay" ? "valley" : "bay"]
      : courseIds.filter((id) => tracks[id].region === region);
  return (
    <div className="picker">
      {region === null ? (
        <button
          className="browse"
          onClick={() => browse(tracks[selected].region)}
        >
          <MapPin />
          All 72 tracks <ChevronRight />
        </button>
      ) : (
        <div className="region">
          <button
            aria-label="Previous region"
            onClick={() => browse((region + 9) % 10)}
          >
            <ChevronLeft />
          </button>
          <span>
            {regions[region][0]} <small>Region {region + 1} / 10</small>
          </span>
          <button
            aria-label="Next region"
            onClick={() => browse((region + 1) % 10)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <div
        className={region === null ? "routes" : "catalog"}
        role="group"
        aria-label="Track"
      >
        {list.map((id) => {
          const t = tracks[id];
          return (
            <button
              key={id}
              aria-label={t.name}
              aria-pressed={id === selected}
              className="route"
              style={{
                ...artPosition(t.region),
                backgroundImage: "url(" + t.sky + ")",
              }}
              onClick={() => {
                update({ track: id });
                browse(null);
              }}
            >
              {id === selected && <Check />}
              {region !== null && (
                <svg className="trace" viewBox="0 0 112 26" aria-hidden="true">
                  <polyline
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                    points={Array.from({ length: 81 }, (_, i) => {
                      const x = center((i * t.length) / 80, t);
                      return (
                        2 +
                        i * 1.35 +
                        "," +
                        (13 -
                          (10 * x) /
                            (Math.abs(t.curve[0]) + Math.abs(t.curve[2])))
                      );
                    }).join(" ")}
                  />
                </svg>
              )}
              <span>
                {t.name}
                <small>
                  {km(t)} •{" "}
                  {region === null
                    ? regions[t.region][0]
                    : "Gold " + time(t.medals[0]).slice(0, 5)}
                </small>
              </span>
            </button>
          );
        })}
      </div>
      {region !== null && (
        <button className="back" onClick={() => browse(null)}>
          <ArrowLeft />
          Back to selection
        </button>
      )}
    </div>
  );
}
function Panel() {
  const { page, save, mode, room } = useGame();
  const track = tracks[save.track],
    record = save.records[save.track];
  return (
    <div className="shade">
      <section
        className={
          page === "Game Modes"
            ? "race-setup"
            : page === "Multiplayer"
              ? "online"
              : ""
        }
      >
        {!room && (
          <button className="back" onClick={() => open("home")}>
            <ArrowLeft /> Main menu
          </button>
        )}
        <h2>{page}</h2>
        {page === "Multiplayer" && <Multiplayer />}
        {page === "Settings" && (
          <>
            <button
              className="row"
              onClick={() => update({ sound: !save.sound })}
            >
              Sound <b>{save.sound ? "On" : "Off"}</b>
            </button>
            <button className="row" onClick={toggleView}>
              Camera <b>{save.cockpit ? "Cockpit" : "Chase"}</b>
            </button>
            <button
              className="row"
              onClick={() =>
                update({
                  quality:
                    save.quality === "Auto"
                      ? "High"
                      : save.quality === "High"
                        ? "Low"
                        : "Auto",
                })
              }
            >
              Graphics <b>{save.quality}</b>
            </button>
            <button
              className="row"
              onClick={() => update({ motion: !save.motion })}
            >
              Camera effects <b>{save.motion ? "On" : "Off"}</b>
            </button>
            <button className="row" onClick={() => open("Controls")}>
              Controls <Gamepad2 />
            </button>
          </>
        )}
        {page === "Controls" && (
          <>
            <p>
              Your car accelerates automatically. A single hit with traffic or a
              barrier ends your run. Pass within 1.12 m to start a combo. Chain
              close passes within four seconds for up to 8× points.
            </p>
            {[
              "Steer|A D / ← →",
              "Brake|S / ↓ / Space",
              "Extra throttle|W / ↑",
              "Switch camera|C",
              "Pause|Esc / P",
              "Retry|R",
            ].map((line) => (
              <div className="row" key={line}>
                {line.split("|")[0]}
                <b>{line.split("|")[1]}</b>
              </div>
            ))}
            <p>
              <b>Mouse</b> • Drag with the left button to steer. Hold the right
              button to brake or the middle button for extra throttle.
            </p>
            <p>
              <b>Gamepad</b> • Steer with the left stick or D-pad. Use LT to
              brake and RT for extra throttle. X switches views, Y retries and
              Start pauses. Use the D-pad and A to choose, B to go back and LB /
              RB to browse cars.
            </p>
            <p>
              On touchscreens, hold the arrows to drive. Use the camera and
              pause buttons at the top.
            </p>
          </>
        )}
        {page === "Game Modes" && (
          <>
            <div className="choices">
              <CoursePicker />
              <div>
                {(["Quick Race", "Time Trial", "Endless Highway"] as const).map(
                  (m) => (
                    <button
                      key={m}
                      aria-pressed={mode === m}
                      className={"row mode " + (mode === m ? "selected" : "")}
                      onClick={() => useGame.setState({ mode: m })}
                    >
                      {m === "Time Trial" ? (
                        <Timer />
                      ) : m === "Endless Highway" ? (
                        <Infinite />
                      ) : (
                        <Flag />
                      )}
                      <span>
                        {m}
                        <small>
                          {m === "Time Trial"
                            ? "Beat your best • 6 splits"
                            : m === "Endless Highway"
                              ? "Drive until you crash"
                              : track.name + " • " + km(track)}
                        </small>
                      </span>
                      {mode === m && <Check />}
                    </button>
                  ),
                )}
                <button
                  className="row mode"
                  onClick={() => open("Multiplayer")}
                >
                  <Users />
                  <span>
                    Multiplayer<small>Private room • 12 seats</small>
                  </span>
                  <ChevronRight />
                </button>
                {mode === "Time Trial" && (
                  <button
                    className="row ghost-option"
                    aria-pressed={save.showGhost}
                    onClick={() => update({ showGhost: !save.showGhost })}
                  >
                    <span>
                      Personal ghost
                      <small>
                        {record.ghost
                          ? "Race your best run"
                          : record.trial.length
                            ? "Beat your time to record"
                            : "Finish a trial to record"}
                      </small>
                    </span>
                    <b>{save.showGhost ? "On" : "Off"}</b>
                  </button>
                )}
                {mode === "Time Trial" ? (
                  <div className="row">
                    Best time{" "}
                    <b>
                      {record.trial.length
                        ? time(record.trial.at(-1)!)
                        : "No finish yet"}
                    </b>
                  </div>
                ) : (
                  <div className="row">
                    Best score{" "}
                    <b>
                      {format(
                        mode === "Quick Race" ? record.best : record.endless,
                      )}
                    </b>
                  </div>
                )}
                {mode === "Quick Race" && (
                  <div className="row">
                    Fastest finish{" "}
                    <b>{record.time ? time(record.time) : "No finish yet"}</b>
                  </div>
                )}
                <button className="action" onClick={start}>
                  <Play />
                  Play
                </button>
              </div>
            </div>
          </>
        )}
        {page === "Garage" && <Garage />}
      </section>
    </div>
  );
}
function Garage() {
  const { car, colors, xp } = useGame((s) => s.save);
  const [id, set] = useState(car);
  const locked = xp < unlock[id];
  return (
    <>
      <div className="preview">
        <Suspense>
          <World garage race={null} id={id} color={paint[colors[id]]} />
        </Suspense>
        <button
          aria-label="Previous car"
          onClick={() => set((id + names.length - 1) % names.length)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Next car"
          onClick={() => set((id + 1) % names.length)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="row">
        {names[id]} <b>{speed[id]} km/h</b>
      </div>
      <div className="specs">
        <span>
          Lateral speed <b>{handling[id].toFixed(1)} m/s</b>
        </span>
        <span>
          {locked ? format(unlock[id] - xp) + " XP to unlock" : "Unlocked"}
        </span>
      </div>
      <div className="swatches">
        {paint.map((color, i) => (
          <button
            key={color}
            aria-label={
              ["Violet", "Blue", "Red", "Orange", "Green", "White", "Graphite"][
                i
              ]
            }
            aria-pressed={colors[id] === i}
            style={{ background: color }}
            onClick={() =>
              update({ colors: colors.map((c, j) => (j === id ? i : c)) })
            }
          >
            {colors[id] === i && <Check />}
          </button>
        ))}
      </div>
      <div className="row">
        Car {id + 1} / {names.length} <b>{format(xp)} XP</b>
      </div>
      <button
        className="action"
        disabled={locked || id === car}
        onClick={() => update({ car: id })}
      >
        {locked ? (
          <>
            <Lock />
            Unlocks at {format(unlock[id])} XP
          </>
        ) : id === car ? (
          <>
            <Check />
            Selected
          </>
        ) : (
          "Select car"
        )}
      </button>
    </>
  );
}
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
  const { ready, save, room } = useGame();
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
    <div className="hud">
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
        <div>
          <small>{trial ? (r.ghost ? "Ghost" : "Best") : "Score"}</small>
          {trial
            ? r.previous.length
              ? time(r.previous.at(-1)!)
              : "--:--.--"
            : format(r.score)}
        </div>
        <div>
          <small>Time</small>
          {time(r.time)}
        </div>
        <div>
          <small>{r.finite ? "Remaining" : "Distance"}</small>
          {((r.finite ? trackLength - r.d : r.d) / 1000).toFixed(2)} km
        </div>
      </div>
      <RaceTools />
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
      {r.combo > 0 && (
        <div className="combo">
          ×{r.combo} combo
          <div style={{ width: r.chain * 25 + "%" }} />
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
      ) : (
        r.notice > 0 && <div className="notice">{r.message}</div>
      )}
      {(!ready || r.status === "count" || r.time < 0.6) && (
        <div className="count" aria-live="polite">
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
      )}
      {room && <LiveBoard />}
      {!watching && <Touch />}
    </div>
  );
}
function End({ r }: { r: Race }) {
  const paused = useGame((s) => s.page === "paused"),
    won = r.status === "won";
  const trial = r.mode === "Time Trial";
  const prior = r.previous.at(-1);
  return (
    <div className="shade overlay">
      <section>
        <h2>{paused ? "Paused" : won ? "Finish!" : "Crashed"}</h2>
        <small>
          {r.track.name} • {r.mode}
        </small>
        {r.impact && (
          <p>
            {r.impact === "Barrier"
              ? "You hit the guardrail."
              : "You hit traffic."}
          </p>
        )}
        {trial && (
          <div className="row">
            <Timer />
            Time Trial <b>{time(r.time)}</b>
          </div>
        )}
        {trial && (
          <div className="row">
            {won ? "Previous best" : "Best time"}
            <b>{prior ? time(prior) : "No finish yet"}</b>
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
        {won && (
          <p>
            <Medal />
            {r.time < r.track.medals[0]
              ? "Gold"
              : r.time < r.track.medals[1]
                ? "Silver"
                : "Bronze"}{" "}
            medal • +2,000 finish bonus
          </p>
        )}
        {!paused && (
          <div className="row">
            Final score <b>{format(r.score)}</b>
          </div>
        )}
        <div className="row">
          {Math.floor(r.d)} m{" "}
          <b>{trial ? r.checkpoints.length + " / 6 splits" : time(r.time)}</b>
        </div>
        <div className="row">
          {r.passes} {r.passes === 1 ? "overtake" : "overtakes"}{" "}
          <b>
            {r.near} {r.near === 1 ? "near miss" : "near misses"}
          </b>
        </div>
        <div className="row">
          Best combo {r.bestCombo ? "×" + r.bestCombo : "0"}
          <b>{Math.round(r.top * 3.6)} km/h</b>
        </div>
        {!paused && (
          <p>
            +{format(r.score)} garage XP{" "}
            {r.improved && (trial ? " • New best time" : " • Personal best")}
          </p>
        )}
        {paused && (
          <button className="action" onClick={() => open("race")}>
            <Play />
            Resume
          </button>
        )}
        <button
          className={"action " + (paused ? "secondary" : "")}
          onClick={start}
        >
          <RotateCcw />
          {won ? (trial ? "Race again" : "Next race") : "Retry"}
        </button>
        <button className="back" onClick={() => open("home")}>
          <ArrowLeft /> Main menu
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
          {page === "race" ? (
            <Hud r={race} />
          ) : room ? (
            <div className="shade overlay">
              <section>
                <h2>Live race</h2>
                <p>The race continues while this menu is open.</p>
                <button className="action" onClick={() => open("race")}>
                  Return to race
                </button>
                <button className="back" onClick={() => leaveRoom()}>
                  Leave room
                </button>
              </section>
            </div>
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
