import { outfitSize, outfitDistance } from "../../packages/shared/outfit";
import { distance } from "../../packages/shared/distance";
import { point } from "../../packages/shared/index";
import { z } from "zod";
import { Server } from "socket.io";
import { randomBytes } from "node:crypto";
import { rules, type Rules, type Point } from "../../packages/shared/index";
import { data, save, type User } from "./store";
import { Round } from "./round";
import { kit } from "./laser";
import { registry, countPoints, gps } from "../../packages/shared/games";
export function available(s: Rules) {
  const g = registry(data.overrides, data.hidden).find(
    (x) => x.slug === s.game,
  );
  if (
    !g?.enabled ||
    !g.status ||
    (g.number === 2 && (!s.laser || s.public || s.minutes > 10)) ||
    s.limit < g.min ||
    s.limit > g.max
  )
    throw Error("Unavailable game or invalid capacity");
  const t = s.target ?? g.initial;
  if (
    t < g.low ||
    t > g.high ||
    s.points.length !== countPoints(g.number, t) ||
    s.points.some(
      (p, i) =>
        distance(s, p) > s.radius - 20 ||
        s.points.slice(0, i).some((q) => distance(q, p) < 41),
    )
  )
    throw Error("Mark points 41 m apart and 20 m inside the boundary.");
  return g;
}
type Fix = Point & { time: number; accuracy: number };
type Player = {
  outfit?: number[];
  color: number;
  weapon: number;
  name: string;
  hunter: boolean;
  ready: boolean;
  caught: boolean;
  fix?: Fix;
  clue?: Point;
  sample?: Point;
};
type Room = {
  engine?: Round;
  code: string;
  settings: Rules;
  players: Player[];
  start: number;
  end: number;
  result: string;
};
export const rooms = new Set<Room>();
export const online = new Map<string, number>();
const roomOf = (name: string) =>
  [...rooms].find((r) => r.players.some((p) => p.name === name));
const makePlayer = (name: string, hunter = false): Player => ({
  color: 0,
  weapon: 0,
  name,
  hunter,
  ready: false,
  caught: false,
});
export function lobby(
  io: Server,
  session: (token: string) => User | undefined,
) {
  const user = (name: string) => data.users.find((x) => x.name === name)!;
  function send(r: Room) {
    for (const p of r.players)
      io.to(p.name).emit("room", {
        code: r.code,
        settings: r.settings,
        start: r.start,
        end: r.end,
        result: r.result,
        round: r.engine?.view(p.name, Date.now(), locate(r)),
        players: r.players.map(
          ({ name, hunter, ready, caught, color, weapon, outfit }) => ({
            outfit: r.result ? undefined : outfit,
            color,
            weapon,
            name,
            hunter,
            ready,
            caught,
            online: online.has(name),
          }),
        ),
        now: Date.now(),
        clues: p.hunter
          ? r.players
              .filter((q) => !q.hunter && !q.caught && q.clue)
              .map((q) => q.clue)
          : [],
      });
  }
  function leave(r: Room, name: string) {
    io.to(name).emit("room", null);
    r.players = r.players.filter((p) => p.name !== name);
    if (!r.players.length) rooms.delete(r);
    else {
      if (r.start && !r.result) {
        r.result = "Cancelled · player left";
        clear(r);
      }
      send(r);
    }
  }
  function clear(r: Room) {
    for (const p of r.players) {
      delete p.fix;
      delete p.clue;
      delete p.sample;
    }
  }
  function locate(r: Room) {
    return (name: string) => {
      const p = r.players.find((x) => x.name === name);
      return p && valid(r, p, Date.now()) ? p.fix : undefined;
    };
  }
  function finish(r: Room, hunters = false) {
    if (r.result) return;
    const engine = r.engine;
    r.result = engine?.result || (hunters ? "Hunters" : "Shadows") + " win";
    clear(r);
    data.matches++;
    const counts = (data.counts ??= {});
    counts[r.settings.game] = (counts[r.settings.game] || 0) + 1;
    for (const p of r.players) {
      const u = user(p.name),
        seat = engine?.seats.find((x) => x.name === p.name),
        win =
          engine && seat
            ? !!engine.winners?.includes(seat)
            : p.hunter === hunters;
      const xp = engine ? 0 : win ? 50 : 15;
      (u.results ??= []).unshift({
        game: r.settings.game,
        date: new Date().toISOString(),
        win,
        seconds: Math.max(0, Math.floor((Date.now() - r.start) / 1000)),
        score: seat?.score ?? xp,
        xp,
        role:
          engine && seat ? engine.role(seat) : p.hunter ? "Hunter" : "Shadow",
      });
      if (win) u.wins++;
      u.xp += xp;
      u.history.unshift(
        new Date().toISOString().slice(0, 10) +
          " · " +
          (engine?.game.name ?? "Manhunt") +
          " · " +
          r.result +
          " · +" +
          xp +
          " XP",
      );
    }
    void save()?.catch(console.error);
    send(r);
  }
  function valid(r: Room, p: Player, now: number) {
    return (
      p.fix &&
      now - p.fix.time < 12000 &&
      distance(r.settings, p.fix) <= r.settings.radius &&
      online.has(p.name)
    );
  }
  const tick = setInterval(() => {
    const now = Date.now();
    for (const s of io.sockets.sockets.values())
      if (!session(s.data.token)) s.disconnect(true);
    for (const r of rooms) {
      if (!r.start || r.result) continue;
      if (r.engine) {
        if (now < r.start) continue;
        if (
          gps(r.engine.game) &&
          ((now >= r.end && r.players.some((p) => !valid(r, p, now))) ||
            (now > r.start + 20000 &&
              r.players.some((p) => !p.fix || now - p.fix.time > 30000)))
        ) {
          r.result = "Cancelled · GPS unavailable or outside arena";
          clear(r);
        } else {
          r.engine.tick(now, locate(r));
          if (r.engine.result) {
            finish(r);
            continue;
          }
        }
        send(r);
        continue;
      }
      const chase = r.start + r.settings.head * 1000;
      if (
        now >= chase + 15000 &&
        r.players.some((p) => !p.caught && (!p.fix || now - p.fix.time > 30000))
      ) {
        r.result = "Cancelled · GPS unavailable";
        clear(r);
        send(r);
        continue;
      }
      if (now >= r.end) {
        if (r.players.every((p) => p.caught || valid(r, p, now)))
          finish(r, false);
        else {
          r.result = "Cancelled · missing or out-of-bounds GPS";
          clear(r);
          send(r);
        }
        continue;
      }
      if (now >= chase && Math.floor((now - chase) / 1000) % 15 === 0) {
        for (const p of r.players) {
          p.clue = p.sample;
          p.sample = valid(r, p, now)
            ? {
                lat: Math.round(p.fix!.lat * 1000) / 1000,
                lng: Math.round(p.fix!.lng * 1000) / 1000,
              }
            : undefined;
        }
        send(r);
      }
    }
  }, 1000);
  tick.unref();

  io.use((s, next) => {
    const token = process.env.WEB_ORIGIN
      ? s.handshake.auth?.token
      : s.request.headers.cookie?.match(/(?:^|; *)sid=([^;]+)/)?.[1];
    if (!token || !session(token)) return next(Error("Login required"));
    s.data.token = token;
    next();
  });
  io.on("connection", (s) => {
    const current = () => session(s.data.token);
    const u = current()!,
      name = u.name;
    s.join(name);
    online.set(name, (online.get(name) || 0) + 1);
    const old = roomOf(name);
    if (old) send(old);
    else s.emit("room", null);
    s.on("disconnect", () => {
      const count = online.get(name)! - 1;
      if (count) online.set(name, count);
      else {
        online.delete(name);
        const r = roomOf(name);
        if (r) {
          send(r);
          setTimeout(() => {
            if (!online.has(name) && roomOf(name) === r) leave(r, name);
          }, 45000).unref();
        }
      }
    });
    let stamp = 0,
      n = 0;
    s.on("action", (op, b, ack) => {
      if (typeof ack !== "function") return;
      try {
        if (!current()) {
          s.disconnect();
          return;
        }
        if (Date.now() - stamp > 1000) {
          stamp = Date.now();
          n = 0;
        }
        if (++n > 12) throw Error("Slow down");
        let r = roomOf(name);
        if (op === "create" || op === "join") {
          if (r) throw Error("Room unavailable");
          if (op === "create") {
            r = {
              code: randomBytes(4).toString("hex").toUpperCase(),
              settings: rules.parse(b),
              players: [makePlayer(name, true)],
              start: 0,
              end: 0,
              result: "",
            };
            available(r.settings);
            rooms.add(r);
          } else {
            r = [...rooms].find((x) => x.code === b);
            if (
              !r ||
              r.start ||
              r.players.length >= r.settings.limit ||
              r.players.some(
                (p) =>
                  u.blocked.includes(p.name) ||
                  user(p.name).blocked.includes(name),
              )
            )
              throw Error("Invalid code or unavailable room");
            available(r.settings);
            const newcomer = makePlayer(name);
            while (r.players.some((x) => x.color === newcomer.color))
              newcomer.color++;
            r.players.push(newcomer);
            if (
              r.settings.game === "camera-laser-tag" &&
              r.settings.laser === "camera" &&
              r.players.length === 3
            )
              r.players.forEach((x) => (x.ready = false));
          }
        } else {
          if (!r) throw Error("Join a room first");
          const p = r.players.find((x) => x.name === name)!,
            host = r.players[0] === p;
          if (op === "leave") {
            leave(r, name);
            return ack();
          }
          if (op === "close" && host && !r.start) {
            for (const q of r.players) io.to(q.name).emit("room", null);
            rooms.delete(r);
            return ack();
          }
          if (op === "play" && r.engine && !r.result) {
            r.engine.act(name, b, Date.now(), locate(r), (n) => online.has(n));
            if (r.engine.result) finish(r);
            else send(r);
            return ack();
          }
          if (
            r.engine &&
            (op === "capture" || (op === "gps" && !gps(r.engine.game)))
          )
            throw Error("Action unavailable");
          if (op === "gps" || op === "capture") {
            const now = Date.now();
            if (
              !r.start ||
              now < r.start ||
              now >= r.end ||
              r.result ||
              p.caught
            )
              throw Error("Inactive match");
            if (op === "gps") {
              const f = point
                .extend({
                  accuracy: z
                    .number()
                    .positive()
                    .max(Math.min(30, r.settings.range)),
                  time: z.number(),
                })
                .parse(b);
              if (
                f.time > now + 1000 ||
                now - f.time > 10000 ||
                (p.fix &&
                  (f.time <= p.fix.time ||
                    distance(p.fix, f) >
                      (10 * (f.time - p.fix.time)) / 1000 +
                        f.accuracy +
                        p.fix.accuracy))
              )
                throw Error("Stale or implausible GPS");
              p.fix = f;
              return ack();
            }
            if (
              !p.hunter ||
              now < r.start + r.settings.head * 1000 ||
              !valid(r, p, now)
            )
              throw Error("Capture unavailable");
            const q = r.players.find(
              (x) =>
                !x.hunter &&
                !x.caught &&
                valid(r!, x, now) &&
                distance(p.fix!, x.fix!) <= r!.settings.range,
            );
            if (!q) throw Error("No Shadow in range");
            q.caught = true;
            delete q.fix;
            if (r.players.every((x) => x.hunter || x.caught)) finish(r, true);
            else send(r);
            return ack();
          }
          if (r.start) throw Error("Match already started");
          const target = r.players.find((x) => x.name === b);
          const live =
            r.settings.game === "camera-laser-tag" &&
            r.settings.laser === "camera";
          if (op === "outfit" && live) {
            const outfit = z
              .array(z.number().int().min(0).max(255))
              .length(outfitSize)
              .parse(b);
            if (
              r.players.some(
                (q) =>
                  q !== p && q.outfit && outfitDistance(q.outfit, outfit) < 34,
              )
            )
              throw Error(
                "Outfits too similar. Try different clothing or better light.",
              );
            p.outfit = outfit;
            p.ready = false;
          } else if (op === "kit" && r.settings.game === "camera-laser-tag") {
            const next = kit.parse(b);
            if (r.players.some((x) => x !== p && x.color === next.color))
              throw Error("Colour already taken");
            Object.assign(p, next, { ready: false });
          } else if (op === "ready") {
            if (live && r.players.length > 2 && b && !p.outfit)
              throw Error("Register your outfit first");
            p.ready = !!b;
          } else if (
            op === "team" &&
            r.settings.game === "manhunt" &&
            target &&
            (host || p === target)
          ) {
            target.hunter = !target.hunter;
            target.ready = false;
          } else if (op === "kick" && host && target && target !== p) {
            leave(r, target.name);
            return ack();
          } else if (op === "settings" && host) {
            const next = rules.parse(b);
            available(next);
            if (next.game !== r.settings.game) throw Error("Game locked");
            if (next.limit < r.players.length) throw Error("Too many players");
            if (next.laser !== r.settings.laser)
              r.players.forEach((x) => delete x.outfit);
            r.settings = next;
            r.players.forEach((x) => (x.ready = false));
          } else if (op === "start" && host) {
            const g = available(r.settings);
            if (
              live &&
              r.players.length > 2 &&
              r.players.some((x) => !x.outfit)
            )
              throw Error("Everyone must register their outfit");
            if (g.number !== 1) {
              if (
                r.players.length < g.min ||
                !r.players.every((x) => x.ready && online.has(x.name))
              )
                throw Error("Check group size and readiness");
              const target = r.settings.target ?? g.initial;
              if (g.number === 3 && target >= r.players.length)
                throw Error("Leave at least one survivor");
              if (g.number === 10 && target >= r.settings.minutes * 60)
                throw Error("Reduce hiding time");
              r.start = Date.now() + 5000;
              r.end = r.start + r.settings.minutes * 60000;
              r.engine = new Round(
                g,
                { ...r.settings, target },
                r.players.map((x) => x.name),
                r.start,
                r.end,
                r.players.map(({ color, weapon }) => ({ color, weapon })),
              );
              send(r);
              return ack();
            }

            if (
              !r.players.every((x) => x.ready && online.has(x.name)) ||
              !r.players.some((x) => x.hunter) ||
              !r.players.some((x) => !x.hunter)
            )
              throw Error("Both teams must be online and ready");
            r.start = Date.now() + 5000;
            r.end =
              r.start + r.settings.head * 1000 + r.settings.minutes * 60000;
          } else throw Error("Action unavailable");
        }
        send(r);
        ack();
      } catch (e) {
        ack(
          e instanceof Error && e.constructor === Error
            ? e.message
            : "Check game settings",
        );
      }
    });
  });
}
