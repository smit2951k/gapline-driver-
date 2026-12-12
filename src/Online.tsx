import { useState } from "react";
import { ArrowLeft, Flag, LogOut, Users, ArrowRight, Eye } from "lucide-react";
import { useGame, open, time, format } from "./store";
import { joinRoom, leaveRoom, sendRoom, stream } from "./network";
import { tracks } from "./tracks";
import { names, paint } from "./sim";
export function Multiplayer() {
  const { save, room, connectionError, connecting } = useGame();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [passenger, setPassenger] = useState(false);
  const track = tracks[room?.track ?? save.track];
  if (!room)
    return (
      <>
        <p>
          Invite friends to {track.name} or enter a room code. Up to 12 people
          can join, including passengers.
        </p>
        <label className="field">
          Driver name
          <input
            maxLength={16}
            autoComplete="off"
            value={name}
            placeholder="Driver"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button
          className="action"
          disabled={connecting}
          onClick={() => joinRoom(name, "", false)}
        >
          <Users />
          Create room
        </button>
        <label className="field">
          Room code
          <input
            inputMode="numeric"
            placeholder="6 digits"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
        </label>
        <button
          aria-pressed={passenger}
          className="row"
          onClick={() => setPassenger(!passenger)}
        >
          Join as passenger <b>{passenger ? "On" : "Off"}</b>
        </button>
        <button
          disabled={connecting || code.length !== 6}
          className="action secondary"
          onClick={() => joinRoom(name, code, passenger)}
        >
          Join room <ArrowRight />
        </button>
        {connecting && <p role="status">Connecting…</p>}
        {connectionError && (
          <p role="alert" className="error">
            {connectionError}
          </p>
        )}
      </>
    );
  const host = room.host === room.self;
  const results = room.phase === "results";
  return (
    <>
      <div className="room-code">
        <span>
          {track.name}
          <small>{room.members.length} / 12 seats</small>
        </span>
        <strong aria-label="Room code">{room.code}</strong>
      </div>
      {results ? (
        <>
          <h3>Race results</h3>
          {room.board.map((d, i) => {
            const user = room.members.find((m) => m.id === d.id)!;
            return (
              <div className="row" key={d.id}>
                <span>
                  {i + 1} · {user.name}
                  {d.id === room.self ? " (you)" : ""}
                  <small>
                    {format(d.score)} pts · {d.near} close passes
                  </small>
                </span>
                <b>
                  {d.status === "won"
                    ? time(d.time)
                    : Math.floor(d.d) +
                      " m · " +
                      (d.status === "crash" ? "Crash" : "Timeout")}
                </b>
              </div>
            );
          })}
        </>
      ) : (
        <>
          <p>
            Share the code with friends. Fastest finish wins. Watch out for
            traffic and barriers; crashes restart from your crash spot.
          </p>
          {room.members.map((m) => (
            <div className="row" key={m.id}>
              <span>
                {m.name} {room.self === m.id ? "(you)" : ""}
                {room.host === m.id && <small>Host</small>}
              </span>
              {m.passenger ? (
                <b>
                  <Eye size={16} /> Passenger
                </b>
              ) : (
                <b>
                  <i className="chip" style={{ background: paint[m.color] }} />
                  {names[m.car]}
                </b>
              )}
            </div>
          ))}
        </>
      )}
      {host ? (
        <button className="action" onClick={() => sendRoom({ type: "start" })}>
          <Flag />
          {results ? "Race again" : "Start race"}
        </button>
      ) : (
        <p>Waiting for the host to start the race.</p>
      )}
      <button className="back" onClick={() => leaveRoom()}>
        <LogOut />
        Leave room
      </button>
    </>
  );
}

export function LiveBoard() {
  const room = useGame((s) => s.room);
  const frame = stream.frame;
  if (!room || !frame) return null;
  const watching = frame.watch !== room.self;
  const own = frame.board.find((d) => d.id === room.self);
  const driver = room.members.find((m) => m.id === frame.watch);
  const drivers = frame.board.filter(
    (d) => d.status === "running" || d.status === "count",
  );
  const index = drivers.findIndex((d) => d.id === frame.watch);
  function change(delta: number) {
    sendRoom({
      type: "watch",
      id: drivers[(index + delta + drivers.length) % drivers.length].id,
    });
  }
  return (
    <div className="live">
      {watching && drivers.length > 1 && (
        <button aria-label="Previous driver" onClick={() => change(-1)}>
          <ArrowLeft />
        </button>
      )}
      <span>
        {watching ? (
          <>
            <small>
              {own
                ? (own.status === "crash" ? "Crashed" : "Finished") +
                  " · Watching"
                : "Passenger"}
            </small>
            {driver?.name}
          </>
        ) : (
          <>
            P{frame.board.findIndex((d) => d.id === room.self) + 1} /{" "}
            {frame.board.length}
            <small>Room {room.code}</small>
          </>
        )}
      </span>
      {watching && drivers.length > 1 && (
        <button aria-label="Next driver" onClick={() => change(1)}>
          <ArrowRight />
        </button>
      )}
    </div>
  );
}
