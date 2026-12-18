export function checkDeployment(env: NodeJS.ProcessEnv) {
  if (env.NODE_ENV !== "production") return;
  if (env.RENDER_EXTERNAL_URL) {
    env.ORIGIN ??= env.RENDER_EXTERNAL_URL;
    if (env.PREVIEW_KEY || env.LOCAL_PREVIEW)
      throw Error("Disable preview mode on Render");
  }
  const required = [
    "ORIGIN",
    "JWT_SECRET",
    "FIREBASE_PROJECT_ID",
    "FIREBASE_APP_ID",
    "FIREBASE_API_KEY",
  ];
  if (!env.ATLAS_HOST) required.push("MONGO_URI");
  const missing = required.filter((k) => !env[k]?.trim());
  if (missing.length)
    throw Error("Missing production settings: " + missing.join(", "));
  if (env.TEST_MODE || env.JWT_SECRET!.length < 32)
    throw Error("Disable TEST_MODE and use a long random signing secret");
  const url = new URL(env.ORIGIN!);
  if (url.protocol !== "https:" || url.origin !== env.ORIGIN)
    throw Error(
      "ORIGIN must be a single HTTPS origin without a trailing slash",
    );
  if (env.TRUST_PROXY_HOPS && !/^[0-5]$/.test(env.TRUST_PROXY_HOPS))
    throw Error("Invalid proxy hop count");
  if (env.PREVIEW_KEY && !env.LOCAL_PREVIEW)
    throw Error("Preview gate is reserved for the local preview launcher");
}
checkDeployment(process.env);
