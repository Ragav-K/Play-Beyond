import "./config";
import mongoose from "mongoose";
import { flushWrites } from "./store";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import cookies from "cookie-parser";
import { rateLimit } from "express-rate-limit";
const app = express(),
  server = createServer(app);
const prod = process.env.NODE_ENV === "production",
  port = Number(process.env.PORT || 3000);
const origin = process.env.ORIGIN || "http://localhost:" + port;
const split = !!process.env.WEB_ORIGIN;
const webOrigin = process.env.WEB_ORIGIN || origin;
if (
  split &&
  (new URL(webOrigin).origin !== webOrigin || !webOrigin.startsWith("https://"))
)
  throw Error("WEB_ORIGIN must be an exact HTTPS origin");
const io = new Server(server, {
  cors: { origin: webOrigin },
  allowRequest: (req, cb) =>
    cb(null, !req.headers.origin || req.headers.origin === webOrigin),
});
app.disable("x-powered-by");
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 0));
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(self), geolocation=(self), microphone=()",
    "Content-Security-Policy":
      "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  });
  next();
});
app.get("/healthz", (_, res) => {
  const ok = !prod || mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ ok });
});
app.use(express.json({ limit: "8kb" }), cookies());
const key = process.env.PREVIEW_KEY;
if (key) {
  const pass = createHash("sha256").update(key).digest("hex");
  app.post(
    "/unlock",
    rateLimit({ windowMs: 60000, limit: 40 }),
    express.urlencoded({ extended: false, limit: "1kb" }),
    (req, res) => {
      if (req.headers.origin !== origin || req.body?.code !== key)
        return void res
          .status(403)
          .send("Incorrect access code. Go back and try again.");
      res
        .cookie("preview", pass, {
          secure: true,
          httpOnly: true,
          sameSite: "lax",
          maxAge: 86400000,
        })
        .redirect(303, "/");
    },
  );
  app.use((req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (req.cookies.preview === pass) return next();
    if (req.path !== "/") return void res.sendStatus(403);
    res.send(
      `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Play Beyond</title><style>body{background:#090b0c;color:white;font:16px system-ui;margin:18vh auto;padding:24px;max-width:400px}h1{font-size:42px;font-style:italic}button,input{box-sizing:border-box;width:100%;padding:15px;border:0;border-radius:8px;margin:10px 0;font:inherit}button{background:#b2ff35;font-weight:bold}</style><h1>PLAY BEYOND</h1><form method="post" action="/unlock"><label>Friends preview · Access code<input required name="code" type="password"></label><button>Enter preview →</button></form>`,
    );
  });
}
const api = express.Router();
if (split)
  app.use("/api/v1", (req, res, next) => {
    res.vary("Origin");
    if (req.headers.origin && req.headers.origin !== webOrigin)
      return void res.sendStatus(403);
    res.set({
      "Access-Control-Allow-Origin": webOrigin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    if (req.method === "OPTIONS") return void res.sendStatus(204);
    next();
  });
app.use("/api/v1", rateLimit({ windowMs: 60000, limit: 240 }), api);
api.get("/health", (_, res) => res.json({ ok: true }));
import { data, save, type User } from "./store";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import mail from "nodemailer";
if (prod && (!process.env.JWT_SECRET || !origin.startsWith("https://")))
  throw Error("Configure HTTPS and JWT_SECRET");
const secret = process.env.JWT_SECRET || randomBytes(32).toString("hex");
const find = (name: string) => data.users.find((u) => u.name === name);
function session(token: string) {
  try {
    const payload = jwt.verify(token, secret) as jwt.JwtPayload;
    const u = find(payload.sub!);
    if (
      u &&
      (!projectId || payload.uid === u.id) &&
      !u.banned &&
      u.version === payload.v
    )
      return u;
  } catch {}
}
import { projectId, firebasePlayer } from "./firebase";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    req.method === "POST" &&
    (req.headers.origin !== webOrigin || !req.is("application/json"))
  )
    return void res.sendStatus(403);
  res.locals.user = session(
    split
      ? (req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1] ?? "")
      : req.cookies.sid,
  );
  next();
});
api.post(
  "/auth/:op",
  rateLimit({ windowMs: 60000, limit: 15 }),
  async (req, res) => {
    const op = req.params.op,
      b = req.body;
    if (op === "logout") {
      const u = res.locals.user;
      if (u) {
        u.version++;
        await save();
      }
      return void res.clearCookie("sid").json({});
    }
    if (projectId) {
      if (op !== "firebase")
        return void res.status(403).json({ error: "Use Firebase sign-in" });
      const player = await firebasePlayer(b);
      if (!player) return void res.json({ profileRequired: true });
      if (split)
        return void res.json({
          sessionToken: jwt.sign(
            { sub: player.name, v: player.version, uid: player.id },
            secret,
            { expiresIn: "2h" },
          ),
        });
      return void res
        .cookie(
          "sid",
          jwt.sign(
            { sub: player.name, v: player.version, uid: player.id },
            secret,
            { expiresIn: "7d" },
          ),
          {
            httpOnly: true,
            secure: prod,
            sameSite: "strict",
            maxAge: 604800000,
          },
        )
        .json({});
    }
    const email = op === "reset" ? "" : z.email().parse(b.email).toLowerCase();
    let u = data.users.find((x) => x.email === email);
    if (op === "forgot") {
      if (!process.env.SMTP_URL) throw Error("Mail delivery is not configured");
      if (u) {
        const key = randomBytes(32).toString("hex");
        u.reset = digest(key);
        u.expiry = Date.now() + 900000;
        await save();
        await mail.createTransport(process.env.SMTP_URL).sendMail({
          from: process.env.FROM,
          to: email,
          subject: "Reset Play Beyond password",
          text: origin + "/#reset/" + key,
        });
      }
      return void res.json({});
    }
    const password = z
      .string()
      .min(10)
      .refine((p) => Buffer.byteLength(p) <= 72)
      .parse(b.password);
    if (op === "signup") {
      const name = z
        .string()
        .regex(/^[A-Za-z0-9_]{3,18}$/)
        .parse(b.name);
      const hash = await bcrypt.hash(password, 12);
      if (!b.adult || find(name) || data.users.some((x) => x.email === email))
        throw Error("Check age confirmation or choose another name and email");
      u = {
        id: randomBytes(16).toString("hex"),
        name,
        email,
        hash,
        version: 0,
        xp: 0,
        wins: 0,
        history: [],
        friends: [],
        blocked: [],
        requests: [],
        notes: [],
        private: false,
      };
      data.users.push(u);
      await save();
    } else if (op === "reset") {
      const hash = await bcrypt.hash(password, 12);
      u = data.users.find(
        (x) => x.reset === digest(b.token) && x.expiry! > Date.now(),
      );
      if (!u) throw Error("Invalid or expired link");
      delete u.reset;
      u.hash = hash;
      u.version++;
      await save();
      return void res.json({});
    } else if (
      op !== "login" ||
      !u ||
      u.banned ||
      !(await bcrypt.compare(password, u.hash))
    )
      throw Error("Invalid credentials");
    res
      .cookie(
        "sid",
        jwt.sign({ sub: u.name, v: u.version }, secret, { expiresIn: "7d" }),
        { httpOnly: true, secure: prod, sameSite: "strict", maxAge: 604800000 },
      )
      .json({});
  },
);
import { registry, overrideSchema } from "../../packages/shared/games";
const catalogue = () => registry(data.overrides, data.hidden);
api.get("/games", (_, res) => res.json(catalogue().filter((g) => g.enabled)));
api.get("/games/:slug", (req, res) => {
  const g = catalogue().find((x) => x.enabled && x.slug === req.params.slug);
  if (g) res.json(g);
  else res.sendStatus(404);
});
const admin = (u: User) => !!u.id && u.id === process.env.ADMIN_ID;
api.get("/state", (_, res) => {
  const u: User = res.locals.user;
  res.json({
    firebase: projectId
      ? {
          projectId,
          apiKey: process.env.FIREBASE_API_KEY,
          appId: process.env.FIREBASE_APP_ID,
          authDomain: projectId + ".firebaseapp.com",
        }
      : undefined,
    list: [...rooms]
      .filter((r) => r.settings.public && !r.start)
      .map((r) => ({
        code: r.code,
        name: r.settings.name,
        slots: r.settings.limit - r.players.length,
      })),
    overrides: data.overrides ?? {},
    hidden: data.hidden,
    user: u && {
      name: u.name,
      xp: u.xp,
      wins: u.wins,
      results: u.results,
      history: u.history,
      notes: u.notes,
      private: u.private,
      friends: u.friends,
      blocked: u.blocked,
      requests: u.requests,
      admin: admin(u)
        ? {
            hidden: data.hidden,
            users: data.users.map(({ name, banned }) => ({ name, banned })),
            reports: data.reports,
            matches: data.matches,
            games: catalogue().map((g) => ({
              ...g,
              count: data.counts?.[g.slug] ?? 0,
              sessions: [...rooms]
                .filter((r) => r.settings.game === g.slug && !r.result)
                .map(
                  (r) =>
                    r.settings.name +
                    " · " +
                    r.players.length +
                    (r.start ? " playing" : " waiting"),
                ),
            })),
            rooms: rooms.size,
            online: online.size,
          }
        : null,
    },
    leaders: data.users
      .filter((x) => !x.private && !x.banned)
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 50)
      .map(({ name, xp }) => ({ name, xp })),
  });
});
api.use((_, res, next) => (res.locals.user ? next() : res.sendStatus(401)));
api.post("/configure", async (req, res) => {
  if (!admin(res.locals.user)) return void res.sendStatus(403);
  const g = catalogue().find((x) => x.slug === req.body.slug);
  if (!g) throw Error("Unknown game");
  (data.overrides ??= {})[g.slug] = overrideSchema(g).parse(req.body.settings);
  await save();
  res.json({});
});
api.post("/social", async (req, res) => {
  const u: User = res.locals.user,
    { action: a, name: n } = z
      .object({ action: z.string(), name: z.string().max(64) })
      .parse(req.body);
  const v = find(n);
  const remove = (arr: string[], x: string) => arr.filter((y) => y !== x);
  const add = (arr: string[], x: string) => {
    if (!arr.includes(x)) arr.push(x);
  };
  if (a === "Make private" || a === "Make public")
    u.private = a === "Make private";
  else if (admin(u) && a === "Resolve") data.reports = remove(data.reports, n);
  else if (
    admin(u) &&
    ["Hide", "Show"].includes(a) &&
    /^(?:[0-9]|1[0-9]|2[0-4])$/.test(n)
  )
    data.hidden = [
      ...data.hidden.filter((x) => x !== +n),
      ...(a === "Hide" ? [+n] : []),
    ];
  else if (!v || v === u) throw Error("Player unavailable");
  else if (admin(u) && ["Suspend", "Restore"].includes(a)) {
    v.banned = a === "Suspend";
    v.version++;
  } else if (a === "Report") add(data.reports, u.name + " reported " + n);
  else if (a === "Block") {
    add(u.blocked, n);
    for (const [x, y] of [
      [u, v],
      [v, u],
    ]) {
      x.friends = remove(x.friends, y.name);
      x.requests = remove(x.requests, y.name);
    }
  } else if (a === "Unblock") u.blocked = remove(u.blocked, n);
  else if (v.blocked.includes(u.name) || u.blocked.includes(n))
    throw Error("Player unavailable");
  else if (a === "Request" && !v.private && !u.friends.includes(n))
    add(v.requests, u.name);
  else if (["Accept", "Decline"].includes(a) && u.requests.includes(n)) {
    u.requests = remove(u.requests, n);
    if (a === "Accept") {
      add(u.friends, n);
      add(v.friends, u.name);
      v.requests = remove(v.requests, u.name);
    }
  } else if (a === "Invite" && u.friends.includes(n)) {
    const r = [...rooms].find(
      (x) => !x.start && x.players.some((p) => p.name === u.name),
    );
    if (!r) throw Error("Join a lobby first");
    add(v.notes, u.name + " invited you to join " + r.code);
  } else throw Error("Action unavailable");
  await save();
  res.json({});
});
import { lobby, rooms, online } from "./rooms";
lobby(io, session);
app.use(((err: Error, _req, res, _next) => {
  res.status(400).json({
    error:
      err instanceof z.ZodError
        ? "Check your inputs. Names need 3–18 letters, digits or underscores."
        : err.constructor === Error
          ? err.message
          : "Unable to process request",
  });
}) as express.ErrorRequestHandler);
if (!split) app.use(express.static("apps/web/dist"));
server.listen(
  port,
  process.env.HOST || (prod && !key ? "0.0.0.0" : "127.0.0.1"),
  () => console.log(origin),
);
if (prod) {
  const stop = () => {
    const deadline = setTimeout(() => process.exit(1), 15000);
    deadline.unref();
    io.close(async () => {
      try {
        await flushWrites();
        await mongoose.disconnect();
        process.exit(0);
      } catch {
        process.exit(1);
      }
    });
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}
export { server, io as hub };
