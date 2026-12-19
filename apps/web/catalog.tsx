import React from "react";
import { Guide } from "./Guide";
import {
  browserRules,
  registry,
  definitions,
  launch,
  requirements,
  categories,
  statuses,
  gps,
  type Registered,
  type Overrides,
} from "../../packages/shared/games";
import {
  Flag,
  TimerReset,
  Crosshair,
  Gem,
  ListChecks,
  Route,
  EyeOff,
  Hexagon,
  PackageOpen,
  Orbit,
  Fingerprint,
  ScanFace,
  Drama,
  Crown,
  AlarmClock,
  Skull,
  Tent,
  ShieldPlus,
  HeartPulse,
  Castle,
  RadioTower,
  Satellite,
  Search,
} from "lucide-react";

export const modes = [...definitions]
  .sort((a, b) => a.id - b.id)
  .map((g) => [g.name]);
export const safety =
  "Play with trusted friends in a permitted open area away from roads, traffic, railways and restricted areas. Stop moving to check your screen. Never touch or chase bystanders. Walk only. No driving, cycling, real weapons, physical props or physical tagging. Stay stationary for camera practice.";

const icons = [
  Flag,
  TimerReset,
  Crosshair,
  Gem,
  ListChecks,
  Route,
  EyeOff,
  Hexagon,
  PackageOpen,
  Orbit,
  Fingerprint,
  ScanFace,
  Drama,
  Crown,
  AlarmClock,
  Skull,
  Tent,
  Satellite,
  ShieldPlus,
  HeartPulse,
  Castle,
  RadioTower,
];
function Cover({ g }: { g: Registered }) {
  const n = g.number,
    Icon = icons[n - 4],
    hue = (n * 137 + 33) % 360;
  return (
    <div
      className="poster"
      style={{
        backgroundImage:
          n <= 3
            ? "url(/" + (n - 1) + ".png)"
            : "radial-gradient(ellipse at 55% 70%,hsl(" +
              hue +
              " 88% 46%),hsl(" +
              (hue + 22) +
              " 74% 12%) 75%,#090b0c)",
      }}
    >
      {Icon && (
        <svg viewBox="0 0 400 210" aria-hidden="true">
          <g stroke="#fff" opacity=".22" fill="none">
            {Array.from({ length: 12 }, (_, i) => (
              <ellipse
                key={i}
                cx="200"
                cy="101"
                rx={66 + i * (6 + (n % 8))}
                ry={62 + i * 5}
                transform={"rotate(" + n * 17 + " 200 100)"}
              />
            ))}
          </g>
          {[0, 1, 2].map((k) => (
            <polygon
              key={k}
              fill="#050918"
              opacity={0.23 + k * 0.26}
              points={
                "0,220 " +
                Array.from(
                  { length: 41 },
                  (_, i) =>
                    i * 10 +
                    "," +
                    (155 +
                      16 * k +
                      Math.sin(i * 0.38 + n + k) * 15 -
                      Math.abs(i - 20) * Math.abs(Math.sin(i + n * k)) * 3),
                ).join(" ") +
                " 400,220"
              }
            />
          ))}
          <g transform="translate(157 57)">
            <Icon size={86} color="white" strokeWidth={1.45} />
          </g>
          <text
            x="376"
            y="184"
            fill="#fff"
            opacity=".65"
            fontSize="16"
            textAnchor="end"
            fontFamily="monospace"
          >
            PB / {String(n).padStart(2, "0")}
          </text>
        </svg>
      )}
      <small className={"status s" + g.status}>{statuses[g.status]}</small>
    </div>
  );
}
function facts(g: Registered) {
  return (
    (g.min === g.max ? g.min : g.min + "–" + g.max) +
    (g.max === 1 ? " player" : " players") +
    " · " +
    g.minutes +
    " min · " +
    ["", "Easy", "Moderate", "Hard"][g.level]
  );
}
const details = (g: Registered) => "#game/" + g.slug;
function Card({ g }: { g: Registered }) {
  const href = launch(g);
  return (
    <article className="mode">
      <a href={details(g)} aria-label={g.name}>
        <Cover g={g} />
      </a>
      <section>
        <b>{categories[g.category]}</b>
        <h3>{g.name}</h3>
        <span>
          {g.roles} · {g.format}
        </span>
        <p>{g.description}</p>
        <strong>{facts(g)}</strong>
        <div className="actions">
          <a className="lime" href={details(g)}>
            View details ↗
          </a>
          {href && (
            <a className="btn" href={href}>
              {g.number === 2 ? "Play with friends" : "Play"}
            </a>
          )}
        </div>
      </section>
    </article>
  );
}
function Detail({ g }: { g: Registered }) {
  const href = launch(g);
  return (
    <section className="detail">
      <a className="lime" href="#games">
        ← All games
      </a>
      <div className="split">
        <Cover g={g} />
        <section>
          <b>{categories[g.category]}</b>
          <h2>{g.name}</h2>
          <p>{g.description}</p>
          <strong>{facts(g)}</strong>
          <p>
            {g.roles} · {g.format}
            <br />
            {requirements(g)}
          </p>
          {href ? (
            <>
              <a className="btn" href={href}>
                Create a Room
              </a>
              {g.number === 2 && (
                <a className="btn alt" href="#training">
                  Solo training
                </a>
              )}
              {
                <a className="btn alt" href="#join">
                  Join Room
                </a>
              }
            </>
          ) : (
            <b>Coming soon · Preview only</b>
          )}
        </section>
      </div>
      {g.status === 1 && (
        <article>
          {g.number === 2
            ? "Unranked multiplayer prototype. Camera frames stay on your device. Lighting and similar colours can cause false hits. No shared spatial AR."
            : "Browser prototype · Simplified rules. Check the lobby instructions before playing. No ranked XP."}
        </article>
      )}
      <article>
        <h3>How to play in this browser</h3>
        <p>
          {browserRules[g.number]}{" "}
          {gps(g) && g.number !== 1
            ? "Use fresh GPS inside the agreed area. Default checkpoint range is 20 m."
            : ""}
        </p>
      </article>
      <div className="grid">
        <article>
          <h3>
            {g.number > 2
              ? "Full concept · includes planned features"
              : "How to play"}
          </h3>
          <ol>
            {g.instructions.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </article>
        <article>
          <h3>{g.number > 2 ? "Full scoring design" : "Scoring & victory"}</h3>
          <p>{g.score}</p>
          <p>{g.win}</p>
          <b>Default settings</b>
          <p>
            {g.label} · {g.initial}
            <br />
            Duration · {g.minutes} min
          </p>
        </article>
        <article>
          <h3>Play safely</h3>
          <p>
            {gps(g)
              ? "Choose approved checkpoints. Stop if GPS is inaccurate. "
              : g.tech === "V"
                ? "All actions happen on screen. "
                : "Camera stays on your device. "}
            {safety}
          </p>
          <a href="#safety">Privacy & safety →</a>
        </article>
      </div>
    </section>
  );
}
export const filters = [
  "All categories",
  "All formats",
  "Any device",
  "Any setting",
  "Any status",
  "Any group",
];
export function matches(g: Registered, q: string, f: string[]) {
  const [cat, format, device, place, status, group] = f;
  return (
    g.enabled &&
    [
      g.name,
      g.description,
      g.roles,
      g.format,
      categories[g.category],
      requirements(g),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()) &&
    (!cat || cat === categories[g.category]) &&
    (!format ||
      (format === "Solo"
        ? g.min === 1 || g.number === 2
        : format === "Teams"
          ? g.group === "T"
          : g.group === "S" && g.max > 1)) &&
    (!device ||
      (device === "GPS"
        ? gps(g)
        : device === "Camera"
          ? g.tech === "C" || g.tech === "H"
          : device === "Hybrid"
            ? g.tech === "H"
            : g.tech === "V")) &&
    (!place || (place === "Outdoor" ? gps(g) || g.tech === "C" : !gps(g))) &&
    (!status ||
      (status === "Available"
        ? g.status > 0
        : statuses[g.status] === status)) &&
    (!group || (+group >= g.min && +group <= g.max))
  );
}
export function Public({
  page,
  hidden,
  overrides,
}: {
  page: string;
  hidden: number[];
  overrides?: Overrides;
}) {
  const [q, search] = React.useState(""),
    [f, filter] = React.useState(filters.map(() => ""));
  const home = page === "home",
    key = page.split("/")[1],
    games = registry(overrides, hidden);
  if (page === "safety")
    return (
      <>
        <h2>Safety & privacy</h2>
        <p>{safety}</p>
        <p>
          An active GPS game sends precise GPS readings to the server for
          distance checks. Hunters get approximate delayed clues. Exit to stop
          sharing. Map tiles are loaded from OpenStreetMap. Camera frames stay
          on your device. Accounts, match summaries and social activity are
          stored until removed by the operator.
        </p>
      </>
    );
  if (page === "how") return <Guide />;

  if (page.startsWith("game/")) {
    const g = games.find(
      (x) => x.enabled && (x.slug === key || String(x.id) === key),
    );
    return g ? (
      <Detail g={g} />
    ) : (
      <p>
        Game unavailable. <a href="#games">Browse games</a>
      </p>
    );
  }
  const visible = games.filter((g) => matches(g, home ? "" : q, home ? [] : f));
  return (
    <>
      {home && (
        <section className="hero">
          <small>◉　 REAL-WORLD MULTIPLAYER</small>
          <h1>
            Beyond the screen.
            <br />
            <em>Into the game.</em>
          </h1>
          <p>
            Turn the world around you into your playground. Discover real-world
            multiplayer games, challenge your friends, explore new arenas and
            experience gaming beyond the screen.
          </p>
          <a className="btn" href="#games">
            Explore Games　↗
          </a>{" "}
          <a className="btn alt" href="#create">
            ＋　Create a Room
          </a>
        </section>
      )}

      {home ? (
        <>
          <div className="row">
            <h2>Featured games</h2>
            <a className="lime" href="#games">
              View all games →
            </a>
          </div>
          <div className="grid">
            {visible.slice(0, 3).map((g) => (
              <Card key={g.id} g={g} />
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="row">
            <h2>Discover games</h2>
            <b aria-live="polite">
              {visible.length} of {games.filter((g) => g.enabled).length} games
            </b>
          </div>
          <div className="filters">
            <label>
              <Search size={19} />
              <input
                type="search"
                aria-label="Search games"
                value={q}
                placeholder="Search games, mechanics or roles"
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {[
              categories,
              ["Solo", "Teams", "Individual"],
              ["GPS", "Camera", "Hybrid", "Virtual"],
              ["Indoor", "Outdoor"],
              ["Available", ...statuses],
              Array.from({ length: 24 }, (_, i) => String(i + 1)),
            ].map((options, i) => (
              <select
                key={i}
                value={f[i]}
                aria-label={filters[i]}
                onChange={(e) =>
                  filter(f.map((s, j) => (j === i ? e.target.value : s)))
                }
              >
                <option value="">{filters[i]}</option>
                {options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                    {i === 5 ? " players" : ""}
                  </option>
                ))}
              </select>
            ))}
            <button
              className="alt"
              onClick={() => {
                search("");
                filter(filters.map(() => ""));
              }}
            >
              Reset
            </button>
          </div>
          {!visible.length && (
            <p>No matches. Try a different group size or reset filters.</p>
          )}
          {categories.map((cat, i) => {
            const list = visible.filter((g) => g.category === i);
            return list.length ? (
              <section key={cat}>
                <h2>{cat}</h2>
                <div className="grid">
                  {list.map((g) => (
                    <Card g={g} key={g.id} />
                  ))}
                </div>
              </section>
            ) : null;
          })}
        </>
      )}
      {home && (
        <>
          <h2>How it works</h2>
          <p>
            Pick a game. Invite your crew. Meet in a safe arena and compete for
            XP.
          </p>
          <a href="#how">Learn the rules →</a>　
          <a href="#leaders">Community leaderboard →</a>
          <h2>Ready to play?</h2>
          <p>{safety}</p>
          <a className="btn" href="#create">
            Create a Room
          </a>
        </>
      )}
    </>
  );
}
