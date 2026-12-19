import React, { useState, useEffect } from "react";
import { io } from "socket.io-client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  browserRules,
  gps,
  registry,
  countPoints,
  type Registered,
} from "../../packages/shared/games";
import { safety } from "./catalog";
import { useLens, Loadout, LaserMatch } from "./Laser";
import { pigments, gear } from "../../packages/shared/laser";
import { distance } from "../../packages/shared/distance";
function Match({ r, me }: { r: any; me: any }) {
  const ref = React.useRef<HTMLDivElement>(null),
    s = r.settings;
  const clockOffset = React.useRef(r.now - Date.now());
  const [now, time] = useState(r.now),
    [message, say] = useState("Waiting for GPS…");
  const extra = r.round,
    field = gps(registry().find((g) => g.slug === s.game)!),
    [answer, input] = useState("");
  const chasing = extra ? r.start : r.start + s.head * 1000;
  const active = !r.result && !me.caught && now >= r.start && now < r.end;
  useEffect(() => {
    const id = setInterval(() => time(Date.now() + clockOffset.current), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (r.result || !field) return;
    const m = L.map(ref.current!).setView(s, 16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(m);
    m.fitBounds(L.circle(s, { radius: s.radius }).addTo(m).getBounds());
    s.points?.forEach((x: any, i: number) =>
      L.circle(x, { radius: 20, color: "orange" })
        .bindTooltip(String(i + 1), { permanent: true })
        .addTo(m),
    );
    r.clues.forEach((c: any) =>
      L.circle(c, { radius: 80, color: "orange" }).addTo(m),
    );
    const dot = L.circleMarker(s, { color: "green" });
    let live = true,
      last: GeolocationPosition | undefined,
      watch: number | undefined;
    function send() {
      if (
        !live ||
        !last ||
        Date.now() + clockOffset.current >= r.end ||
        !socket.connected
      )
        return;
      const { latitude: lat, longitude: lng, accuracy } = last.coords;
      const f = { lat, lng, time: last.timestamp, accuracy };
      dot.setLatLng(f).addTo(m);
      if (accuracy > Math.min(30, s.range))
        return say("GPS too imprecise · ±" + Math.round(accuracy) + " m");
      socket.emit("action", "gps", f, (error: string) =>
        say(
          error ||
            (distance(s, f) > s.radius
              ? "Outside safe area! Return safely."
              : "GPS ±" + Math.round(accuracy) + " m"),
        ),
      );
    }
    if (active) {
      if (!navigator.geolocation) say("GPS requires HTTPS and device support");
      else {
        const poll = () =>
          navigator.geolocation.getCurrentPosition(
            (p) => {
              last = p;
              send();
            },
            (e) => say(e.message),
            { enableHighAccuracy: true, timeout: 4000, maximumAge: 0 },
          );
        poll();
        watch = window.setInterval(poll, 5000);
      }
    }
    return () => {
      live = false;
      if (watch !== undefined) clearInterval(watch);
      m.remove();
    };
  }, [active, r.result, JSON.stringify(r.clues)]);
  const until = now < r.start ? r.start : now < chasing ? chasing : r.end;
  return (
    <>
      <h2>{r.result || extra?.role || (me.hunter ? "Hunter" : "Shadow")}</h2>
      <button onClick={() => act("leave")}>
        {r.result ? "Leave results" : "Emergency exit"}
      </button>
      {r.result ? (
        <p>
          {!extra && r.result.includes("win")
            ? "XP earned · " +
              (r.result.startsWith(me.hunter ? "Hunters" : "Shadows") ? 50 : 15)
            : "No XP awarded"}
          　
          <a href="#dashboard" onClick={() => act("leave")}>
            View profile
          </a>
        </p>
      ) : (
        <>
          <h3>
            {me.caught
              ? "Captured"
              : now < r.start
                ? "Countdown"
                : now < chasing
                  ? "Shadow head start"
                  : extra
                    ? "Playing"
                    : "Chase"}{" "}
            · {Math.max(0, Math.ceil((until - now) / 1000))}s
          </h3>
          <p>
            {field && active && message}{" "}
            {!extra &&
              me.hunter &&
              "Orange circles are delayed approximate clues."}
          </p>
          {extra && active && (
            <article>
              <p>{extra.hint}</p>
              {extra.actions.some((x: any) => x.puzzle) && (
                <label>
                  Solve · {extra.question}
                  <input
                    inputMode="numeric"
                    value={answer}
                    onChange={(e) => input(e.target.value)}
                  />
                </label>
              )}
              {extra.actions.map((x: any, index: number) => (
                <button
                  key={index}
                  onClick={() => {
                    act("play", { index, version: extra.version, answer });
                    input("");
                  }}
                >
                  {x.label}
                  {x.puzzle ? " · puzzle" : ""}
                </button>
              ))}
            </article>
          )}
          {!extra && me.hunter && (
            <button disabled={now < chasing} onClick={() => act("capture")}>
              Capture
            </button>
          )}
          <div ref={ref} style={{ height: field ? "45vh" : 0 }} />
        </>
      )}
      {extra
        ? extra.board.map((x: any) => (
            <article key={x.name}>
              {x.name}　{x.role}　{x.score != null && x.score + " pts"}{" "}
              {x.hp != null && x.hp + " HP"}
            </article>
          ))
        : r.players.map((p: any) => (
            <div key={p.name}>
              {p.name} ·{" "}
              {p.caught ? "Captured" : p.hunter ? "Hunter" : "Shadow"}
            </div>
          ))}
    </>
  );
}
import { backend, sessionToken } from "./client";
const socket = io(backend || location.origin, {
  autoConnect: false,
  auth: (cb) => cb({ token: sessionToken() }),
});
function act(op: string, b: unknown = null, done?: (error?: string) => void) {
  socket.timeout(5000).emit("action", op, b, (err: any, msg: string) => {
    if (done)
      return done(
        err
          ? "Save not confirmed. Check your connection and room settings."
          : msg,
      );
    if (err || msg) alert(msg || "Connection interrupted");
  });
}
function Arena({
  settings,
  submit,
  g,
}: {
  g: Registered;
  settings?: any;
  submit: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const field = gps(g),
    [target, setTarget] = useState<number>(settings?.target ?? g.initial),
    [points, mark] = useState<L.LatLng[]>(settings?.points ?? []),
    count = countPoints(g.number, target);
  const [center, pick] = useState<L.LatLng | undefined>(
    !field ? L.latLng(0, 0) : settings && L.latLng(settings.lat, settings.lng),
  );
  const [radius, size] = useState(settings?.radius || 100);
  const map = React.useRef<L.Map | null>(null);
  const request = React.useRef(0);
  const estimate = React.useRef<L.Circle | null>(null);
  const [locationNote, note] = useState("");
  const [locating, busy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const revision = React.useRef(0);
  function edited() {
    revision.current++;
    setFeedback("");
  }
  function locate() {
    edited();
    const id = ++request.current;
    if (!navigator.geolocation)
      return note("Location unavailable. Tap the map instead.");
    busy(true);
    note("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request.current !== id) return;
        busy(false);
        const { latitude, longitude, accuracy } = coords;
        if (
          ![accuracy, latitude, longitude].every(Number.isFinite) ||
          accuracy < 0 ||
          Math.abs(latitude) > 85 ||
          Math.abs(longitude) > 180
        )
          return note("Location unavailable. Tap the map instead.");
        const point = L.latLng(latitude, longitude);
        estimate.current?.remove();
        pick(point);
        if (accuracy > 50) {
          const m = map.current!;
          estimate.current = L.circle(point, {
            radius: accuracy,
            color: "#42baff",
            dashArray: "6 6",
            fillOpacity: 0.09,
            interactive: false,
          }).addTo(m);
          m.fitBounds(estimate.current.getBounds(), {
            padding: [18, 18],
            maxZoom: 17,
          });
          const error =
            accuracy >= 1000
              ? (accuracy / 1000).toFixed(1) + " km"
              : Math.ceil(accuracy) + " m";
          note(
            "Arena centre selected · approximate location ±" +
              error +
              ". Blue shows GPS uncertainty. Check the entire green arena is clear of roads. Tap the map to move it if needed.",
          );
          return;
        }
        map.current?.setView(point, 17);
        note(
          "Current location selected · ±" +
            Math.ceil(accuracy) +
            " m. Tap the map to adjust.",
        );
      },
      (error) => {
        if (request.current !== id) return;
        busy(false);
        note(
          error.code === 1
            ? "Location permission denied. Tap the map or allow location in browser settings."
            : "Location unavailable. Retry or tap the map.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
    );
  }
  useEffect(() => {
    if (!field) return;
    const m = L.map(ref.current!).setView(center || [20, 78], center ? 16 : 4);
    map.current = m;
    if (g.number === 1 && !settings && navigator.permissions?.query) {
      const id = request.current;
      navigator.permissions
        .query({ name: "geolocation" })
        .then((permission) => {
          if (id === request.current && permission.state === "granted")
            locate();
        })
        .catch(() => {
          /* Manual selection remains available. */
        });
    }
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(m);

    return () => {
      request.current++;
      m.remove();
    };
  }, []);
  useEffect(() => {
    if (!field) return;
    const m = map.current!;
    const tap = (e: L.LeafletMouseEvent) => {
      edited();
      request.current++;
      busy(false);
      estimate.current?.remove();
      note("Map location selected.");
      const pt = e.latlng.wrap();
      if (!center || !count) pick(pt);
      else if (points.length < count) mark([...points, pt]);
    };
    m.on("click", tap);
    const circles = points.map((p, i) =>
      L.circle(p, { radius: 20, color: "orange" })
        .bindTooltip(String(i + 1), { permanent: true })
        .addTo(m),
    );
    return () => {
      m.off("click", tap);
      circles.forEach((x) => x.remove());
    };
  }, [center, count, points]);
  useEffect(() => {
    if (center && field) {
      const circle = L.circle(center, { radius, color: "#649900" }).addTo(
        map.current!,
      );
      const pin = L.circleMarker(center, {
        radius: 6,
        color: "#111",
        fillColor: "#b5ff32",
        fillOpacity: 1,
        interactive: false,
      }).addTo(map.current!);
      return () => {
        pin.remove();
        circle.remove();
      };
    }
  }, [center, radius]);
  return (
    <form
      className="arena"
      onChange={edited}
      onSubmit={(e) => {
        e.preventDefault();
        if (saving) return;
        if (!center) return alert("Select the safe area on the map");
        const f = new FormData(e.currentTarget);
        const sent = revision.current;
        if (settings) {
          setSaving(true);
          setFeedback("");
        }
        act(
          submit,
          {
            head: 5,
            range: 20,
            ...Object.fromEntries(f),
            game: g.slug,
            target,
            points,
            public: f.has("public"),
            lat: center.lat,
            lng: center.lng,
            radius,
          },
          settings
            ? (error) => {
                setSaving(false);
                setFeedback(
                  error ||
                    (sent === revision.current
                      ? "Settings saved. Everyone can ready up again."
                      : "Earlier settings saved. Save again to apply your latest edits."),
                );
              }
            : undefined,
        );
      }}
    >
      <h3>{g.name}</h3>
      {g.number === 2 && (
        <>
          <label>
            Battle mode
            <select name="laser" defaultValue={settings?.laser ?? "camera"}>
              <option value="camera">Live Tag · same space</option>
              <option value="arena">Drone Arena · online</option>
            </select>
          </label>
          <p>
            Private · 2–6 players. Live Tag uses your rear camera to detect torsos. For 3+ players register outfits before starting. Choose Drone Arena to play without cameras.
          </p>
          <a className="lime" href="#training">
            Solo training
          </a>
        </>
      )}
      {g.number !== 1 && (
        <label>
          {g.label}
          <input
            type="number"
            required
            value={target}
            min={g.low}
            max={g.high}
            onChange={(e) => {
              setTarget(+e.target.value);
              mark([]);
            }}
          />
        </label>
      )}
      {field && !settings && (
        <p>
          Private by default. Pick a safe area on the map, then invite your
          friends.{" "}
          <a className="lime" href="#how">
            How to play →
          </a>
        </p>
      )}
      <label>
        Room name
        <input
          name="name"
          required
          minLength={2}
          maxLength={40}
          defaultValue={settings?.name || g.name}
        />
      </label>
      {Object.entries({
        limit: ["Players", g.max, g.min, g.max],
        minutes: ["Minutes", g.minutes, 1, g.number === 2 ? 10 : 90],
        ...(g.number === 1
          ? {
              head: ["Head start · seconds", g.initial, 5, 180],
              range: ["Capture distance · m", 20, 10, 50],
            }
          : {}),
      }).map(([k, [label, v, min, max]]) => (
        <label key={k}>
          {label}
          <input
            type="number"
            name={k}
            defaultValue={settings?.[k] ?? v}
            min={min}
            max={max}
            required
          />
        </label>
      ))}
      {g.number !== 2 && (
        <label>
          <input
            type="checkbox"
            name="public"
            defaultChecked={settings?.public}
          />{" "}
          List publicly
        </label>
      )}
      {field && (
        <>
          <label>
            Safe radius · metres
            <input
              type="number"
              min={50}
              max={2000}
              value={radius}
              onChange={(e) => size(+e.target.value)}
            />
          </label>
          <p>
            Check the arena centre before creating your room. Everyone who joins
            can see it. {safety}
          </p>
          {g.number === 1 && (
            <>
              <button type="button" disabled={locating} onClick={locate}>
                Use my location
              </button>
              <p role="status">
                {locationNote ||
                  "Use your current location or tap the map to choose a different centre."}
              </p>
            </>
          )}
          {count > 0 && (
            <p>
              After choosing the centre, tap {count} approved points in order,
              41 m apart and 20 m inside the circle. {points.length}/{count}{" "}
              <button
                type="button"
                onClick={() => {
                  edited();
                  pick(undefined);
                  mark([]);
                }}
              >
                Reset map
              </button>
            </p>
          )}
          <div ref={ref} style={{ height: 320 }} />
          {!center && !locating && (
            <p>Choose an arena centre before creating the room.</p>
          )}
          <label>
            <input
              key={JSON.stringify([center, radius, points])}
              disabled={!center || locating}
              type="checkbox"
              required
            />{" "}
            I checked the entire area and route for safe access.
          </label>
        </>
      )}
      <button
        disabled={saving || locating || !center || points.length !== count}
      >
        {saving
          ? "Saving…"
          : feedback.startsWith("Settings saved.")
            ? "✓ Settings saved"
            : settings
              ? "Save settings"
              : "Create a Room"}
      </button>
      {settings && (
        <div role="status" aria-live="polite" className="lime">
          {feedback}
        </div>
      )}
    </form>
  );
}
export function Lobby({
  name,
  page,
  list,
  games,
}: {
  games: Registered[];
  name: string;
  page: string;
  list: any[];
}) {
  const [r, set] = useState<any>(),
    [connected, status] = useState(false);
  const cam = useLens(
    !!(
      connected &&
      r?.settings.game === "camera-laser-tag" &&
      r.settings.laser === "camera" &&
      !r.result
    ),
  );
  const roomHeading = React.useRef<HTMLHeadingElement>(null);
  // Creating a room replaces the form without a route change. Only scroll
  // on room entry, never on roster, readiness or settings updates.
  React.useLayoutEffect(() => {
    roomHeading.current?.scrollIntoView({
      block: "start",
      behavior: "instant",
    });
  }, [r?.code]);
  useEffect(() => {
    socket
      .on("room", set)
      .on("connect", () => status(true))
      .on("disconnect", () => status(false))
      .on("connect_error", () => status(false))
      .connect();
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);
  if (!connected)
    return (
      <>
        <p>Connecting to lobby… Check your connection or sign in again.</p>
        <button onClick={() => socket.connect()}>Retry</button>
      </>
    );
  const selected = games.find(
    (g) =>
      g.slug === (page.split("/")[1] || "manhunt") && g.enabled && g.status,
  );
  if (!r)
    return (
      <>
        <h2>{page.startsWith("create") ? "Create room" : "Join room"}</h2>
        {page.startsWith("create") ? (
          selected ? (
            <Arena key={selected.slug} g={selected} submit="create" />
          ) : (
            <a href="#games">Choose an available game</a>
          )
        ) : (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  "join",
                  String(new FormData(e.currentTarget).get("code"))
                    .trim()
                    .toUpperCase(),
                );
              }}
            >
              <input
                aria-label="Room code"
                autoCapitalize="characters"
                maxLength={8}
                minLength={8}
                pattern="[a-fA-F0-9]{8}"
                placeholder="Room code"
                name="code"
                defaultValue={page.split("/")[1]}
                required
              />
              <button>Join</button>
            </form>
            <h2>Public rooms</h2>
            {list.length
              ? list.map((x) => (
                  <button key={x.code} onClick={() => act("join", x.code)}>
                    {x.name} · {x.slots} open
                  </button>
                ))
              : "No open rooms"}
          </>
        )}
      </>
    );
  const host = r.players[0].name === name,
    me = r.players.find((p: any) => p.name === name),
    s = r.settings;
  const g = games.find((x) => x.slug === s.game)!,
    classic = g.number === 1,
    teams =
      classic &&
      (!r.players.some((p: any) => p.hunter) ||
        !r.players.some((p: any) => !p.hunter));
  const laser = g.number === 2,
    needsOutfit=laser && s.laser==="camera" && r.players.length>2 && !me.outfit,
    needsCamera = laser && s.laser === "camera" && (!cam.stream || needsOutfit);
  if (r.start)
    return laser ? (
      <LaserMatch r={r} me={me} act={act} cam={cam} />
    ) : (
      <Match r={r} me={me} />
    );
  const readyCount = r.players.filter((p: any) => p.ready && p.online).length;
  const reason =
    r.players.length < g.min
      ? "Invite at least one more player."
      : teams
        ? "Choose at least one Hunter and one Shadow."
        : r.players.some((p: any) => !p.online)
          ? "Waiting for players to reconnect."
          : readyCount !== r.players.length
            ? "Everyone must tap Ready, including the host."
            : host
              ? "Your teams are ready."
              : "Waiting for the host to start.";
  return (
    <>
      <h2 ref={roomHeading} style={{ scrollMarginTop: 16 }}>
        {s.name}
      </h2>
      <div className="invite">
        <div>
          <small>Room code</small>
          <h3>{r.code}</h3>
        </div>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                location.origin + "/#join/" + r.code,
              );
              alert("Invitation copied");
            } catch {
              prompt("Share code", r.code);
            }
          }}
        >
          Copy invite
        </button>
        {navigator.share && (
          <button
            className="alt"
            onClick={async () => {
              try {
                await navigator.share({
                  title: "Play Beyond",
                  text: "Join my Play Beyond room " + r.code,
                  url: location.origin + "/#join/" + r.code,
                });
              } catch (e) {
                if ((e as Error).name !== "AbortError")
                  alert("Use Copy invite instead.");
              }
            }}
          >
            Share
          </button>
        )}
      </div>
      <p>
        {s.public ? "Public" : "Private"} {g.name} · {r.players.length}/
        {s.limit} · {s.minutes} min ·{" "}
        {classic
          ? s.head + "s lead · capture within " + s.range + " m"
          : g.label + " · " + s.target}{" "}
        {gps(g) && s.radius + " m radius"}
      </p>
      <p>{browserRules[g.number]}</p>
      {laser && <Loadout r={r} me={me} act={act} cam={cam} />}
      <p role="status">
        <b>
          {readyCount}/{r.players.length} ready
        </b>
        　{reason}
      </p>
      {r.players.map((p: any, i: number) => (
        <article key={p.name}>
          {i === 0 ? "♛ " : ""}
          {p.name} ·{" "}
          {laser
            ? (s.laser === "camera" ? "" : pigments[p.color] + " · ") + gear[p.weapon]
            : classic
              ? p.hunter
                ? "Hunter"
                : "Shadow"
              : "Role at start"}{" "}
          {laser && s.laser==="camera" && r.players.length>2 && (p.outfit?" · Registered ":" · Needs scan ")} · {!p.online ? "Offline" : p.ready ? "Ready" : "Waiting"}　
          {classic && (host || p === me) && (
            <button className="alt" onClick={() => act("team", p.name)}>
              Switch team
            </button>
          )}
          {host && i > 0 && (
            <button className="alt" onClick={() => act("kick", p.name)}>
              Remove
            </button>
          )}
        </article>
      ))}
      <p>
        {gps(g)
          ? safety +
            " Ready confirms your consent to share GPS during the game."
          : laser
            ? "Stay stationary in a clear area. Play only with consenting friends. No physical contact."
            : "Virtual play only."}{" "}
        Stay on this page. Leaving disconnects you after 45 seconds.
      </p>
      {gps(g) && (
        <p>
          <a
            href={
              "https://www.openstreetmap.org/?mlat=" +
              s.lat +
              "&mlon=" +
              s.lng +
              "#map=17/" +
              s.lat +
              "/" +
              s.lng
            }
            target="_blank"
            rel="noreferrer"
          >
            Review arena on OpenStreetMap ↗
          </a>
        </p>
      )}
      {needsCamera && <p>{needsOutfit?"Register your outfit before you ready up.":"Enable the camera before you ready up."}</p>}
      <button
        disabled={needsCamera && !me.ready}
        onClick={() => act("ready", !me.ready)}
      >
        {me.ready ? "Unready" : "Ready"}
      </button>
      {host && (
        <button
          disabled={
            needsCamera ||
            readyCount !== r.players.length ||
            teams ||
            r.players.length < g.min
          }
          onClick={() => act("start")}
        >
          Start game
        </button>
      )}
      <button className="alt" onClick={() => act("leave")}>
        Leave
      </button>
      {host && (
        <>
          <button
            className="alt"
            onClick={() => confirm("Close room?") && act("close")}
          >
            Close room
          </button>
          <h3>Edit settings</h3>
          <p>Saving changes resets everyone’s ready status.</p>
          <Arena g={g} settings={s} submit="settings" />
        </>
      )}
    </>
  );
}
