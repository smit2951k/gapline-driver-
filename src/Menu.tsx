import {
  lazy,
  Suspense,
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
} from "react";
import {
  Play,
  CarFront,
  Flag,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ChevronRight,
  ChevronLeft,
  Keyboard,
  Trophy,
  Timer,
  ArrowLeft,
  Check,
  Lock,
  Infinity as Infinite,
  MapPin,
  ArrowRight,
  Users,
  Gamepad2,
  RotateCcw,
  Mouse,
  Smartphone,
  SlidersHorizontal,
  Route,
  Palette,
  Monitor,
  Camera,
} from "lucide-react";
import gsap from "gsap";
import {
  useGame,
  open,
  start,
  update,
  toggleView,
  time,
  format,
  resetPreferences,
} from "./store";
import { Multiplayer } from "./Online";
import { tracks, km, courseIds, regions, center, artPosition } from "./tracks";
import {
  names,
  paint,
  speed,
  unlock,
  handling,
  response,
  goblinId,
} from "./sim";
const World = lazy(() => import("./World"));

function Status({ id }: { id?: string }) {
  const { room, connecting, connectionLost } = useGame();
  const status = room
    ? "Connected"
    : connecting
      ? "Connecting"
      : connectionLost
        ? "Connection lost"
        : "Offline";
  return (
    <span id={id} role="status" className="status" data-state={status}>
      <i />
      {status}
    </span>
  );
}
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

export function Home() {
  const { save, loaded } = useGame();
  const record = save.records[save.track],
    track = tracks[save.track];
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!save.motion || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const ctx = gsap.context(() => {
      gsap.from(".intro", {
        opacity: 0,
        x: -12,
        stagger: 0.035,
        duration: 0.2,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, ref);
    return () => ctx.revert();
  }, [save.motion]);
  return (
    <div className="home" ref={ref}>
      <div className="art" />
      <header className="topline">
        <button
          className="location"
          aria-label={"Change track and mode, " + track.name}
          disabled={!loaded}
          onClick={() => open("Game Modes")}
        >
          <img src="/icon.svg" alt="" />
          <span>{track.name}</span>
          <small>{km(track)}</small>
          <ChevronRight />
        </button>
        <button
          className="network"
          aria-label="Multiplayer lobby"
          aria-describedby="lobby-state"
          disabled={!loaded}
          onClick={() => open("Multiplayer")}
        >
          <span>Multiplayer</span>
          <Status id="lobby-state" />
          <ChevronRight />
        </button>
        <Tools />
      </header>
      <main>
        <p className="tag intro">Find the gap. Own the road.</p>
        <h1 className="intro">
          Gapline<span>Highway Rush</span>
        </h1>
        <nav className="intro" aria-label="Main menu">
          <button className="action" onClick={start} disabled={!loaded}>
            Quick Race
            <Play fill="currentColor" />
          </button>
          <button onClick={() => open("Garage")} disabled={!loaded}>
            <CarFront />
            Garage
          </button>
          <button
            onClick={() => open("Game Modes")}
            disabled={!loaded}
            aria-label="Game Modes"
          >
            <Flag />
            <span>
              <span className="mode-prefix">Game </span>Modes
            </span>
          </button>
          <button onClick={() => open("Settings")} disabled={!loaded}>
            <SlidersHorizontal />
            Settings
          </button>
        </nav>
      </main>
      <footer>
        <div className="records">
          <div>
            <Route />
            <span>
              <small>Best distance</small>
              <b>
                {record.distance != null
                  ? (record.distance / 1000).toFixed(2) + " km"
                  : record.time || record.trial.length
                    ? km(track)
                    : "—"}
              </b>
            </span>
          </div>
          <div>
            <Trophy />
            <span>
              <small>Best score</small>
              <strong>{format(record.best)}</strong>
            </span>
          </div>
          <button onClick={() => open("Garage")} disabled={!loaded}>
            <CarFront />
            <span>
              <small>Selected car</small>
              <b>{names[save.car]}</b>
            </span>
            <ChevronRight />
          </button>
        </div>
        <button className="controls-link" onClick={() => open("Controls")}>
          <Keyboard />
          Controls
        </button>
      </footer>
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

function Modes() {
  const { save, mode } = useGame();
  const track = tracks[save.track],
    record = save.records[save.track];
  return (
    <div className="choices">
      <CoursePicker />
      <div className="events">
        {(["Quick Race", "Time Trial", "Endless Highway"] as const).map((m) => (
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
        ))}
        <button className="row mode" onClick={() => open("Multiplayer")}>
          <Users />
          <span>
            Multiplayer
            <small>
              12 seats • <Status />
            </small>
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
              {format(mode === "Quick Race" ? record.best : record.endless)}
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
  );
}
function Controls() {
  return (
    <div className="manual">
      <h3>
        <Gamepad2 />
        Keyboard &amp; gamepad
      </h3>
      {[
        ["Steer", "A D / ← →", "Stick / D-pad"],
        ["Throttle", "W / ↑", "RT"],
        ["Brake", "S / ↓ / Space", "LT"],
        ["Camera", "C", "X"],
        ["Pause", "Esc / P", "Start"],
        ["Retry", "R", "Y"],
      ].map(([label, key, pad]) => (
        <div key={label} className="keyrow">
          <span>{label}</span>
          <kbd>{key}</kbd>
          <b>{pad}</b>
        </div>
      ))}
      <p>
        D-pad navigates menus. A selects, B returns and LB / RB browse the
        garage.
      </p>
      <h3>
        <Mouse />
        Mouse
      </h3>
      <p>
        Drag left or right to steer. Hold the right button to brake or middle
        for extra throttle.
      </p>
      <h3>
        <Smartphone />
        Touch
      </h3>
      <p>
        Hold the left or right arrow to steer. Use Gas or Brake with your other
        thumb. The car accelerates automatically.
      </p>
    </div>
  );
}

function Preferences() {
  const { save } = useGame();
  return (
    <div className="preferences">
      <h3>
        <Monitor />
        Display &amp; camera
      </h3>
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
        Graphics{" "}
        <b>
          {save.quality}
          <ChevronRight />
        </b>
      </button>
      <button className="row" onClick={toggleView}>
        Camera{" "}
        <b>
          {save.cockpit ? "Cockpit" : "Chase"} <Camera />
        </b>
      </button>
      <button
        className="row"
        aria-pressed={save.motion}
        onClick={() => update({ motion: !save.motion })}
      >
        Camera effects <b className="toggle">{save.motion ? "On" : "Off"}</b>
      </button>
      <h3>
        <Volume2 />
        Sound &amp; driving
      </h3>
      <button
        className="row"
        aria-pressed={save.sound}
        onClick={() => update({ sound: !save.sound })}
      >
        Sound <b className="toggle">{save.sound ? "On" : "Off"}</b>
      </button>
      <label className="slider">
        Master volume <output>{Math.round(save.volume * 100)}%</output>
        <input
          type="range"
          aria-label="Master volume"
          min="0"
          max="100"
          value={Math.round(save.volume * 100)}
          onChange={(e) => update({ volume: Number(e.target.value) / 100 })}
        />
      </label>
      <label className="slider">
        Mouse &amp; stick sensitivity{" "}
        <output>{save.sensitivity.toFixed(1)}×</output>
        <input
          type="range"
          aria-label="Mouse and stick sensitivity"
          min=".5"
          max="1.5"
          step=".1"
          value={save.sensitivity}
          onChange={(e) => update({ sensitivity: Number(e.target.value) })}
        />
      </label>
      <button className="secondary" onClick={resetPreferences}>
        <RotateCcw />
        Reset defaults
      </button>
    </div>
  );
}

function Garage() {
  const { car, colors, xp } = useGame((s) => s.save);
  const [id, set] = useState(car);
  const locked = xp < unlock[id];
  return (
    <div className="workshop">
      <div className="stage">
        <div className="preview">
          <Suspense fallback={<small>Loading vehicle</small>}>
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
          <small className="drag-tip">Drag to rotate</small>
          <div className="car-title">
            <small>
              Car {id + 1} / {names.length}
            </small>
            <h3>{names[id]}</h3>
          </div>
          <span className="availability">
            {locked ? (
              <>
                <Lock /> Locked
              </>
            ) : id === car ? (
              <>
                <Check />
                Selected
              </>
            ) : (
              "Unlocked"
            )}
          </span>
        </div>
        <div className="specs">
          <span>
            <small>Top speed</small>
            {speed[id]} <em>km/h</em>
          </span>
          <span>
            <small>Lateral speed</small>
            {handling[id].toFixed(1)} <em>m/s</em>
          </span>
          <span title="Steering response rate">
            <small>Response</small>
            {response[id].toFixed(1)} <em>/s</em>
          </span>
        </div>
        <div className="paint">
          <h3>
            <Palette />
            Paint
          </h3>
          <div className="swatches">
            {paint.map((color, i) => (
              <button
                key={color}
                style={{ "--swatch": color } as React.CSSProperties}
                aria-label={
                  [
                    "Violet",
                    "Blue",
                    "Red",
                    "Orange",
                    "Green",
                    "White",
                    "Graphite",
                  ][i]
                }
                aria-pressed={colors[id] === i}
                onClick={() =>
                  update({ colors: colors.map((c, j) => (j === id ? i : c)) })
                }
              >
                {colors[id] === i && <Check />}
              </button>
            ))}
          </div>
        </div>
        {locked ? (
          <div className="locked">
            <Lock />
            {format(unlock[id] - xp)} XP to unlock
          </div>
        ) : id !== car ? (
          <button className="action" onClick={() => update({ car: id })}>
            <Check />
            Select car
          </button>
        ) : (
          <button className="action" onClick={() => open("Game Modes")}>
            Continue <ArrowRight />
          </button>
        )}
        {id === goblinId && (
          <a
            className="model-credit"
            href="/asset-licenses.txt"
            target="_blank"
            rel="noreferrer"
          >
            V12 Goblin by ollitei · CC BY 4.0 · Credits
          </a>
        )}
      </div>
      <div className="roster">
        <h3>
          Vehicle roster{" "}
          <small>
            {unlock.filter((n) => xp >= n).length} / {names.length} unlocked
          </small>
        </h3>
        {names.map((name, i) => (
          <button
            className="row"
            aria-pressed={id === i}
            key={name}
            onClick={() => set(i)}
          >
            <span className="number">{String(i + 1).padStart(2, "0")}</span>
            <i style={{ background: paint[colors[i]] }} />
            {name}
            {i === car ? (
              <Check />
            ) : xp < unlock[i] ? (
              <small>
                {format(unlock[i])} XP <Lock />
              </small>
            ) : (
              <ChevronRight />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Panel() {
  const { page, save, race, room } = useGame();
  return (
    <div className={"shade " + (race ? "overlay" : "")}>
      <section
        className={
          page === "Multiplayer"
            ? "online"
            : page === "Controls"
              ? "controls-page"
              : "panel"
        }
      >
        <header className="panel-head">
          {(!room || race) && (
            <button
              className="back"
              onClick={() => open(race ? "paused" : "home")}
            >
              <ArrowLeft />
              {race ? "Paused" : "Main menu"}
            </button>
          )}
          <h2>{page}</h2>
          {page === "Garage" && (
            <span className="xp">{format(save.xp)} XP</span>
          )}
          {page === "Multiplayer" && <Status />}
        </header>
        {page === "Garage" && <Garage />}
        {page === "Game Modes" && <Modes />}
        {page === "Multiplayer" && <Multiplayer />}
        {page === "Settings" && (
          <div className="settings">
            <Preferences />
            <Controls />
          </div>
        )}
        {page === "Controls" && (
          <>
            <p>
              One collision ends a solo run. Pass within 1.12 m to earn a near
              miss. Chain passes within four seconds for a multiplier up to 8×.
            </p>
            <Controls />
          </>
        )}
      </section>
    </div>
  );
}
