import React, { useState, useRef, useEffect } from "react";
function target() {
  return [15 + Math.random() * 70, 25 + Math.random() * 42];
}
export function Training() {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    audio = useRef<AudioContext | null>(null),
    attempt = useRef(0);
  const [end, start] = useState(0),
    [best, record] = useState(() => {
      try {
        return Number(localStorage.getItem("pb.training.best")) || 0;
      } catch {
        return 0;
      }
    }),
    [weapon, equip] = useState("Pulse"),
    [health, setHealth] = useState(100),
    [shield, setShield] = useState(0),
    [protectedUntil, protect] = useState(0),
    [left, tick] = useState(60),
    [score, add] = useState(0),
    [ammo, load] = useState(12),
    [spot, move] = useState(target),
    [aim, point] = useState([50, 50]),
    [message, say] = useState(""),
    [hit, flash] = useState(false);
  const latest = useRef({ score, health });
  latest.current = { score, health };
  function stop() {
    attempt.current++;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    audio.current?.close();
    audio.current = null;
  }
  useEffect(() => () => stop(), []);
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      const { score, health } = latest.current;
      const seconds = Math.ceil((end - Date.now()) / 1000);
      tick(seconds);
      if (seconds <= 0 || health <= 0) {
        stop();
        start(0);
        say(health <= 0 ? "Armour depleted" : "Training complete");
        if (score > best) {
          record(score);
          try {
            localStorage.setItem("pb.training.best", String(score));
          } catch {}
        }
      }
    }, 200);
    function tilt(e: DeviceOrientationEvent) {
      if (e.gamma != null && e.beta != null)
        point([
          Math.min(95, Math.max(5, 50 + e.gamma)),
          Math.min(95, Math.max(5, e.beta)),
        ]);
    }
    window.addEventListener("deviceorientation", tilt);
    return () => {
      clearInterval(timer);
      window.removeEventListener("deviceorientation", tilt);
    };
  }, [end, best]);
  async function begin(camera: boolean) {
    stop();
    const id = attempt.current;
    if (window.AudioContext) audio.current = new AudioContext();
    say(camera ? "Requesting camera…" : "Practice arena");
    if (camera)
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (id !== attempt.current) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = media;
        video.current!.srcObject = media;
        say("● Camera active");
      } catch {
        if (id === attempt.current)
          say(
            "Camera unavailable. Check HTTPS and permissions or use practice.",
          );
        return;
      }
    if (id !== attempt.current) return;
    tick(60);
    setHealth(100);
    setShield(2);
    protect(0);
    start(Date.now() + 60000);
    add(0);
    load(12);
    move(target());
  }
  function fire(x: number, y: number) {
    const cost = weapon === "Pulse" ? 1 : 2;
    if (ammo < cost || health <= 0 || Date.now() >= end) return;
    load((v) => v - cost);
    const success =
      Math.hypot(
        ((x - spot[0]) * video.current!.clientWidth) / 100,
        ((y - spot[1]) * video.current!.clientHeight) / 100,
      ) < (cost === 1 ? 38 : 55);
    if (!success && Date.now() >= protectedUntil)
      setHealth((v) => Math.max(0, v - 10));
    if (success) {
      add((v) => v + 100);
      move(target());
      flash(true);
      setTimeout(() => flash(false), 180);
    }
    const ctx = audio.current;
    if (ctx) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      g.gain.value = 0.04;
      o.frequency.value = success ? 800 : 180;
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.09);
    }
  }
  return (
    <>
      <h2>Camera Laser Tag</h2>
      <p>
        {message} · Score {score} · Hits {score / 100} · Device best {best}
      </p>
      {!end && (
        <>
          <p>
            Solo training only. Stay stationary in a clear area. Tap targets or
            aim by tilting and press Fire. Camera stays on this device.
          </p>
          <label>
            Emitter
            <select value={weapon} onChange={(e) => equip(e.target.value)}>
              <option value="Pulse">Pulse · single charge</option>
              <option value="Arc">Arc · wide beam, two charges</option>
            </select>
          </label>
          <p>
            Each miss costs 10 HP. Shield blocks misses for five seconds. Two
            uses per drill.
          </p>
          <button onClick={() => begin(true)}>Enable camera</button>
          <button className="alt" onClick={() => begin(false)}>
            Practice without camera
          </button>
        </>
      )}
      <div
        hidden={!end}
        style={{
          position: "relative",
          height: "55vh",
          background: "radial-gradient(#174248,#101522)",
          overflow: "hidden",
          touchAction: "none",
        }}
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = (100 * (e.clientX - r.left)) / r.width,
            y = (100 * (e.clientY - r.top)) / r.height;
          point([x, y]);
          fire(x, y);
        }}
      >
        <video
          autoPlay
          playsInline
          muted
          ref={video}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        <strong
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            background: "#000c",
            padding: 8,
          }}
        >
          HP {health}　◇ {protectedUntil > Date.now() ? "Guarded" : shield}　
          {ammo}/12　{left}s
        </strong>
        {[spot, aim].map(([x, y], i) => (
          <span
            key={i}
            style={{
              position: "absolute",
              left: x + "%",
              top: y + "%",
              transform: "translate(-50%,-50%)",
              fontSize: i ? 35 : 76,
              color: i ? "lime" : "#ff4949",
              textShadow: "0 0 8px black",
            }}
          >
            {i ? "＋" : "◎"}
          </span>
        ))}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: "34%",
            width: "32%",
            height: "18%",
            clipPath: "polygon(0 100%,35% 0,65% 0,100% 100%)",
            background: hit
              ? "white"
              : "linear-gradient(90deg,#102232,cyan,#091422 45% 55%,cyan,#102232)",
          }}
        />
      </div>
      {!!end && (
        <>
          <button onClick={() => fire(aim[0], aim[1])}>Fire</button>
          <button onClick={() => load(12)}>Reload</button>
          <button
            disabled={!shield || protectedUntil > Date.now()}
            onClick={() => {
              protect(Date.now() + 5000);
              setShield((v) => v - 1);
            }}
          >
            Shield
          </button>
          <button
            className="alt"
            onClick={() => {
              stop();
              start(0);
              say("Stopped");
            }}
          >
            Exit
          </button>
        </>
      )}
    </>
  );
}
