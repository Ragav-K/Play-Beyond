import test from "node:test";
import assert from "node:assert/strict";
import { checkDeployment } from "../apps/api/config";
test("production defaults to direct access with verified configuration", () => {
  const env = {
    NODE_ENV: "production",
    JWT_SECRET: "x".repeat(48),
    ORIGIN: "https://play.example.org",
    FIREBASE_PROJECT_ID: "id",
    FIREBASE_APP_ID: "app",
    FIREBASE_API_KEY: "key",
    MONGO_URI: "mongodb://localhost/test",
  };
  checkDeployment(env);
  const hosted = { ...env, ORIGIN: undefined, RENDER_EXTERNAL_URL: "https://play-beyond.onrender.com" };
  checkDeployment(hosted);
  assert.equal(hosted.ORIGIN, hosted.RENDER_EXTERNAL_URL);
  assert.throws(() => checkDeployment({ ...hosted, LOCAL_PREVIEW: "1", PREVIEW_KEY: "stale" }));
  for (const change of [
    { MONGO_URI: "" },
    { JWT_SECRET: "short" },
    { TEST_MODE: "1" },
    { ORIGIN: "http://example.org" },
    { ORIGIN: env.ORIGIN + "/" },
    { PREVIEW_KEY: "stale" },
    { FIREBASE_PROJECT_ID: "" },
    { TRUST_PROXY_HOPS: "true" },
  ])
    assert.throws(() => checkDeployment({ ...env, ...change }));
});
