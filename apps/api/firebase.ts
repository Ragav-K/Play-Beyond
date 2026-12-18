import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { data, save, type User } from "./store";
const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
export const projectId = process.env.FIREBASE_PROJECT_ID;
export async function firebasePlayer(body: Record<string, unknown>) {
  if (!projectId) throw Error("Firebase unavailable");
  const { payload } = await jwtVerify(z.string().parse(body.idToken), keys, {
    issuer: "https://securetoken.google.com/" + projectId,
    audience: projectId,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "auth_time"],
    maxTokenAge: "5m",
  });
  const uid = z.string().min(1).max(128).parse(payload.sub);
  const provider = z
    .object({ sign_in_provider: z.enum(["password", "google.com"]) })
    .parse(payload.firebase);
  if (
    typeof payload.auth_time !== "number" ||
    Math.abs(Date.now() / 1000 - payload.auth_time) > 300
  )
    throw Error("Sign in again");
  const email = z.email().parse(payload.email).toLowerCase();
  const existing = data.users.find((u) => u.id === uid);
  if (existing) {
    if (existing.banned) throw Error("Account suspended");
    return existing;
  }
  if (!body.name || body.adult !== "on") return null;
  const name = z
    .string()
    .regex(/^[A-Za-z0-9_]{3,18}$/)
    .parse(body.name);
  if (data.users.some((x) => x.name === name || x.email === email))
    throw Error("Player name or email already in use");
  const player: User = {
    id: uid,
    name,
    email,
    hash: "",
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
  data.users.push(player);
  try {
    await save();
  } catch {
    data.users.splice(data.users.indexOf(player), 1);
    throw Error("Profile save failed");
  }
  return player;
}
