import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import fs from "node:fs";
const dir = join(process.env.LOCALAPPDATA, "PlayBeyond");
const port = 3013;
const tunnel = spawn(
  join(dir, "cloudflared.exe"),
  [
    "tunnel",
    "--no-autoupdate",
    "--protocol",
    "http2",
    "--url",
    "http://127.0.0.1:" + port,
  ],
  { windowsHide: true },
);
let app;
tunnel.stderr.on("data", (chunk) => {
  const line = chunk.toString();
  const url = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!url || app) {
    if (/ERR|Registered tunnel/.test(line)) console.error(line.slice(0, 300));
    return;
  }
  const key = randomBytes(6).toString("hex");
  fs.writeFileSync(join(dir, "access.txt"), key);
  fs.writeFileSync(join(dir, "preview-origin.txt"), url);
  console.log(url);
  app = spawn(
    process.execPath,
    ["--env-file=.env", "--import", "tsx", "apps/api/index.ts"],
    {
      stdio: "inherit",
      windowsHide: true,
      env: {
        ...process.env,
        PORT: String(port),
        HOST: "127.0.0.1",
        ORIGIN: url,
        NODE_ENV: "production",
        JWT_SECRET: randomBytes(48).toString("hex"),
        PREVIEW_KEY: key,
        LOCAL_PREVIEW: "1",
      },
    },
  );
  app.on("exit", () => tunnel.kill());
});
tunnel.on("exit", () => app?.kill());
process.on("SIGINT", () => {
  app?.kill();
  tunnel.kill();
});
