import React, { useEffect, useRef, useState } from "react";
import { Crosshair, Shield, RotateCw, Radio, Zap, Trophy } from "lucide-react";
import {
  paint,
  pigments,
  gear,
  drone,
  type Fighter,
  type Kit,
} from "../../packages/shared/laser";
import "./laser.css";
import { matchOutfit, stableOutfit } from "../../packages/shared/outfit";
import { shirt, torsoAtSight } from "./torso";
type Act = (op: string, b?: unknown, done?: (error?: string) => void) => void;
type Pilot = Kit & { outfit?: number[]; name: string; online: boolean };
type Props = { r: any; me: Pilot; act: Act; cam: ReturnType<typeof useLens> };
export function useLens(active: boolean) {
  const [stream, show] = useState<MediaStream | null>(null),
    [message, say] = useState("");
  const [tracker, track] = useState<Awaited<
    ReturnType<typeof import("./vision").createTracker>
  > | null>(null);
  const detector = useRef<{ close: () => void } | null>(null);
  const current = useRef<MediaStream | null>(null),
    generation = useRef(0);
  function stop() {
    generation.current++;
    detector.current?.close();
    detector.current = null;
    track(null);
    current.current?.getTracks().forEach((t) => t.stop());
    current.current = null;
    show(null);
    say("");
  }
  useEffect(() => {
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, [active]);
  async function enable() {
    if (!active) return;
    stop();
    const id = generation.current;
    say("Requesting rear camera…");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      if (id !== generation.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      current.current = media;
      say("Loading body tracking on this phone...");
      try {
        const { createTracker } = await import("./vision");
        if (id !== generation.current) return;
        const model = await createTracker();
        if (id !== generation.current) {
          model.close();
          return;
        }
        detector.current = model;
        track(model);
      } catch {
        if (id === generation.current) {
          stop();
          say(
            "Body tracking unavailable. Retry on a supported phone or use Drone Arena.",
          );
        }
        return;
      }
      show(media);
      say("");
      media.getVideoTracks()[0].onended = () => {
        if (id === generation.current) stop();
      };
    } catch {
      if (id === generation.current)
        say(
          "Camera unavailable. Allow camera access or ask the host to select Drone Arena.",
        );
    }
  }
  return { stream, enable, stop, message, tracker, say };
}
function Lens({
  cam,
  onLock,
  group,
  onSample,
}: {
  cam: Props["cam"];
  onLock: (i: number) => void;
  group?: { players: Pilot[]; self: string };
  onSample?: (sample?: number[]) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef({ onLock, group, onSample });
  callback.current = { onLock, group, onSample };
  useEffect(() => {
    callback.current.onLock(-1);
    const v = video.current;
    if (!cam.stream || !v) return;
    v.srcObject = cam.stream;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let previous = -1,
      streak = 0,
      frame = -1,
      seen = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      if (now - seen > 350) {
        previous = -1;
        streak = 0;
        callback.current.onSample?.();
        callback.current.onLock(-1);
      }
      if (
        !cam.tracker ||
        v.readyState < 2 ||
        v.paused ||
        frame === v.currentTime
      )
        return;
      frame = v.currentTime;
      try {
        const poses = cam.tracker.detectForVideo(v, now).landmarks;
        const { onLock, group, onSample } = callback.current;
        let slot = torsoAtSight(poses) ? 1 : -1;
        if (group || onSample) {
          let sample: number[] | undefined;
          if (slot !== -1 && ctx) {
            const scale = Math.min(
              1,
              480 / Math.max(v.videoWidth, v.videoHeight),
            );
            const w = Math.round(v.videoWidth * scale),
              h = Math.round(v.videoHeight * scale);
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            ctx.drawImage(v, 0, 0, w, h);
            const bytes = ctx.getImageData(0, 0, w, h).data;
            sample = shirt(poses, w, h, (x, y) =>
              bytes.subarray((y * w + x) * 4, (y * w + x) * 4 + 3),
            );
          }
          onSample?.(sample);
          slot = sample
            ? group
              ? matchOutfit(sample, group.players, group.self)
              : 1
            : -1;
        }
        streak = slot === previous ? streak + 1 : 1;
        previous = slot;
        onLock(streak >= (group ? 3 : 2) ? slot : -1);
        seen = now;
      } catch {
        clearInterval(timer);
        callback.current.onLock(-1);
        cam.stop();
        cam.say("Tracking stopped. Enable camera to retry.");
      }
    }, 95);
    return () => {
      clearInterval(timer);
      v.srcObject = null;
    };
  }, [cam.stream, cam.tracker]);
  return cam.stream ? (
    <>
      <video autoPlay muted playsInline ref={video} />
      <small className="liveDot">● CAMERA ON</small>
    </>
  ) : (
    <div className="lensPrompt">
      <button
        type="button"
        disabled={
          cam.message.startsWith("Loading") ||
          cam.message.startsWith("Requesting")
        }
        onClick={cam.enable}
      >
        Enable camera
      </button>
      <p>{cam.message || "Video stays on this device."}</p>
    </div>
  );
}
export function Loadout({ r, me, act, cam }: Props) {
  const [lock, set] = useState(-1);
  const samples = useRef<number[][]>([]);
  const [stable, mark] = useState(false);
  const [note, notify] = useState("");
  const [saving, save] = useState(false);
  const group = r.players.length > 2;
  const last = useRef(0);
  function capture(sample?: number[]) {
    last.current = performance.now();
    samples.current = sample ? [...samples.current.slice(-4), sample] : [];
    mark(!!stableOutfit(samples.current));
  }
  function register() {
    const profile = stableOutfit(samples.current);
    if (!profile || performance.now() - last.current > 350)
      return notify("Hold steady and try again.");
    save(true);
    act("outfit", profile, (error) => {
      save(false);
      notify(error || "Outfit registered. Take your phone back.");
    });
  }
  return (
    <section className="loadout">
      <small>
        PULSE CLASH　/　
        {r.settings.laser === "camera" ? "LIVE TAG" : "DRONE ARENA"}
      </small>
      <h3>Choose your blaster</h3>
      {r.settings.laser !== "camera" && (
        <div className="swatches">
          {pigments.map((label, i) => {
            const taken = r.players.some(
              (p: Pilot) => p.color === i && p.name !== me.name,
            );
            return (
              <button
                key={i}
                disabled={taken}
                style={{ color: paint[i] }}
                aria-pressed={i === me.color}
                onClick={() => act("kit", { color: i, weapon: me.weapon })}
              >
                {i === me.color ? "✓ " : "● "}
                {label}
              </button>
            );
          })}
        </div>
      )}
      <div className="swatches">
        {gear.map((x, i) => (
          <button
            key={x}
            aria-pressed={me.weapon === i}
            onClick={() => act("kit", { color: me.color, weapon: i })}
          >
            <Zap size={15} /> {x} ·{" "}
            {i ? "50 HP / 2 charges" : "25 HP / 1 charge"}
          </button>
        ))}
      </div>
      {r.settings.laser === "camera" ? (
        <>
          <p>
            {group
              ? "Have a friend point YOUR rear camera at your shirt, shoulders to hips. Hold still and tap Register my outfit. Only a colour and contrast summary is shared with this room. No photos leave your phone."
              : "Centre your friend's torso. Keep shoulders and hips visible and avoid faces and bystanders. Duels need no outfit scan."}
          </p>
          <div className="scan">
            <Lens
              cam={cam}
              onLock={set}
              onSample={group ? capture : undefined}
            />
            {cam.stream && (
              <Crosshair
                className="sight"
                color={lock > 0 ? "#b5ff32" : "white"}
                size={56}
              />
            )}
          </div>
          {cam.stream && (
            <>
              {group && (
                <div>
                  <button
                    disabled={!stable || saving || lock < 0}
                    onClick={register}
                  >
                    {me.outfit ? "Rescan my outfit" : "Register my outfit"}
                  </button>
                  <p role="status">
                    {note ||
                      (me.outfit
                        ? "Registered"
                        : "Use even light and distinct outfits. Hold steady.")}
                  </p>
                </div>
              )}
              <b>{lock < 0 ? "Centre a torso" : "Torso detected"}</b>{" "}
              <button className="alt" onClick={cam.stop}>
                Stop camera
              </button>
            </>
          )}
        </>
      ) : (
        <p>
          Tap a rival’s moving drone to fire. Each drone is controlled by that
          player’s health, respawn and shield. No camera needed.
        </p>
      )}
      <p>
        12 charges · Reload in 1.5s · Shield for 2s every 12s. Firing drops your
        shield. Changing gear resets Ready.
      </p>
    </section>
  );
}
export function LaserMatch({ r, me, act, cam }: Props) {
  useEffect(() => {
    if (r.result) window.scrollTo(0, 0);
  }, [r.result]);
  const { players, feed }: { players: Fighter[]; feed: string[] } =
    r.round.laser;
  const self = players.find((x) => x.name === me.name)!;
  const camera = r.settings.laser === "camera";
  const [lock, set] = useState(-1),
    [now, time] = useState<number>(r.now),
    [warning, warn] = useState(""),
    [pending, wait] = useState(false);
  const offset = useRef(r.now - Date.now());
  const [sound, mute] = useState(false),
    audio = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (r.result) return;
    const t = setInterval(
      () => time(Date.now() + offset.current),
      camera ? 75 : 33,
    );
    return () => clearInterval(t);
  }, [r.result, camera]);
  useEffect(
    () => () => {
      audio.current?.close();
    },
    [],
  );
  const seconds = (end: number) => Math.max(0, Math.ceil((end - now) / 1000));
  const rivals = players.filter((x) => x.name !== self.name);
  const [shot, flash] = useState(0);
  const fresh = useRef({ slot: -1, at: 0 });
  const target =
    lock < 0
      ? undefined
      : rivals.length === 1
        ? rivals[0]
        : rivals.find((x) => x.color === lock);
  function observe(slot: number) {
    fresh.current = { slot, at: performance.now() };
    set(slot);
  }
  const phase =
    now < r.start
      ? "Get ready · " + seconds(r.start)
      : self.down
        ? "Respawn · " + seconds(self.down)
        : now >= r.end
          ? "Time up"
          : self.reload
            ? "Reloading…"
            : "";
  const locked = !!phase || pending || now < self.next;
  const empty = self.ammo < (self.weapon ? 2 : 1);
  function play(op: string, aim = {}) {
    if (locked || r.result) return;
    if (op === "fire" && empty) {
      warn("Reload");
      return;
    }
    if (camera && op === "fire") flash((n) => n + 1);
    if (sound && audio.current) {
      const ctx = audio.current,
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = op === "fire" ? 760 : 320;
      osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.12);
      gain.gain.value = 0.07;
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.13);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    }
    wait(true);
    warn("");
    act("play", { op, version: self.version, ...aim }, (error) => {
      wait(false);
      warn(error || "");
    });
  }
  const board = [...players].sort(
    (a, b) => b.score - a.score || b.hits - a.hits,
  );
  if (r.result)
    return (
      <article className="loadout">
        <Trophy size={38} color="#b5ff32" />
        <h2>{r.result}</h2>
        {board.map((x, i) => (
          <p key={x.name} style={{ color: paint[x.color] }}>
            {i + 1}. {x.name} · {x.score} tags · {x.hits} hits
          </p>
        ))}
        <p>Unranked · No XP</p>
        <button onClick={() => act("leave")}>Leave results</button>
      </article>
    );
  return (
    <div className="laserHUD">
      <div className="laserTop">
        <b>
          <Radio size={16} /> {camera ? "LIVE TAG" : "DRONE ARENA"}
        </b>
        <strong>
          {Math.floor(seconds(r.end) / 60)}:
          {String(seconds(r.end) % 60).padStart(2, "0")}
        </strong>
        <button
          onClick={() => {
            if (!sound && window.AudioContext) {
              audio.current ??= new AudioContext();
              void audio.current.resume();
            }
            mute(!sound);
          }}
        >
          FX {sound ? "on" : "off"}
        </button>
        <button
          onClick={() => {
            if (confirm("Leave and cancel the match for everyone?"))
              act("leave");
          }}
        >
          Exit
        </button>
      </div>
      <div className="laserRanks">
        {board.map((p) => (
          <span key={p.name} style={{ color: paint[p.color] }}>
            {p.name === self.name ? "YOU" : p.name} <b>{p.score}</b>
          </span>
        ))}
        <span>GOAL {r.settings.target}</span>
      </div>
      <div
        className="laserField"
        style={{
          boxShadow:
            self.damageAt && now - self.damageAt < 370
              ? "inset 0 0 55px #ff3055"
              : self.guard > now
                ? "inset 0 0 38px #23efff"
                : "none",
        }}
        onPointerDown={(e) => {
          if (camera) return;
          const box = e.currentTarget.getBoundingClientRect();
          play("fire", {
            x: (e.clientX - box.left) / box.width,
            y: (e.clientY - box.top) / box.height,
            at: now,
          });
        }}
      >
        {camera ? (
          <>
            <Lens
              cam={cam}
              onLock={observe}
              group={
                rivals.length > 1
                  ? { players: r.players, self: self.name }
                  : undefined
              }
            />
            {cam.stream && (
              <>
                <Crosshair
                  className="sight"
                  color={target ? "#b5ff32" : "white"}
                  size={76}
                />
                <Blaster key={shot} fired={shot > 0} arc={!!self.weapon} />
                <span className="lockName">
                  {target
                    ? target.name + " · " + target.hp + " HP"
                    : rivals.length > 1
                      ? "Scanning outfit"
                      : "Centre torso"}
                </span>
              </>
            )}
          </>
        ) : (
          players
            .filter((x) => x !== self)
            .map((p) => {
              const pos = drone(p.color, now - r.start);
              return (
                <div
                  key={p.name}
                  className="orb"
                  style={{
                    left: pos.x * 100 + "%",
                    top: pos.y * 100 + "%",
                    color: paint[p.color],
                    opacity: p.down ? 0.35 : 1,
                  }}
                >
                  <b style={{ color: "inherit" }}>{p.name}</b>
                  <span>
                    {p.down ? seconds(p.down) : p.guard > now ? "◆" : p.hp}
                  </span>
                </div>
              );
            })
        )}
        <div className="laserFeed">
          {feed.map((x, i) => (
            <div key={i}>{x}</div>
          ))}
        </div>
        {phase && (!camera || cam.stream) && (
          <strong className="laserPhase">{phase}</strong>
        )}
      </div>
      <div className="laserVitals">
        <b style={{ color: paint[self.color] }}>{self.hp} HP</b>
        <span role="status">
          {warning ||
            self.message ||
            (camera ? (target ? "Locked" : "Centre torso") : "Tap a drone")}
        </span>
        <b>{self.ammo}/12</b>
      </div>
      <div className="charges">
        {Array.from({ length: 12 }, (_, i) => (
          <i
            key={i}
            style={{ background: i < self.ammo ? "#b5ff32" : "#35414b" }}
          />
        ))}
      </div>
      <div className="laserControls">
        <button
          disabled={locked || self.ammo === 12}
          onClick={() => play("reload")}
        >
          <RotateCw size={20} />
          Reload
        </button>
        {camera ? (
          <button
            className="laserFire"
            disabled={locked || !cam.stream || !target || empty}
            onClick={() => {
              if (
                target &&
                fresh.current.slot === lock &&
                performance.now() - fresh.current.at < 350
              )
                play("fire", { color: target.color });
            }}
          >
            <Crosshair />
            {gear[self.weapon]} · Fire
          </button>
        ) : (
          <strong>{gear[self.weapon]}</strong>
        )}
        <button
          disabled={locked || self.shield > now}
          onClick={() => play("shield")}
        >
          <Shield size={20} />
          {self.shield > now ? seconds(self.shield) + "s" : "Shield"}
        </button>
      </div>
    </div>
  );
}

function Blaster({ fired, arc }: { fired: boolean; arc: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={fired ? "pulseGun discharged" : "pulseGun"}
      viewBox="0 0 300 200"
      style={{ color: arc ? "#fd9cff" : "#55f6ff" }}
    >
      <defs>
        <linearGradient id="rail" x2="0" y2="1">
          <stop stopColor="#a3bac7" />
          <stop offset=".22" stopColor="#40536a" />
          <stop offset="1" stopColor="#101724" />
        </linearGradient>
      </defs>
      {fired && (
        <path className="bolt" fill="currentColor" d="M150 0 158 100H142Z" />
      )}
      <g stroke="#060e1a" strokeWidth="3" strokeLinejoin="round">
        <path fill="#131d31" d="M121 200 130 108 143 90H157L170 108 179 200Z" />
        <path
          fill="url(#rail)"
          d="M59 200 110 126 128 112H172L190 126 241 200Z"
        />
        <path fill="#202939" d="M79 200 119 138 136 121H164L181 138 221 200Z" />
        <path fill="#0a111c" d="M114 200 134 139H166L186 200Z" />
        <path
          fill="currentColor"
          d="M96 200 124 147 112 200ZM204 200 176 147 188 200ZM145 98H155V112H145Z"
        />
        <path fill="url(#rail)" d="M120 200 137 149H163L180 200Z" />
        <path
          stroke="currentColor"
          fill="none"
          strokeWidth="5"
          d={
            arc
              ? "M152 155 140 171H160L148 190"
              : "M136 175 150 164 164 175M136 188 150 177 164 188"
          }
        />
      </g>
    </svg>
  );
}
