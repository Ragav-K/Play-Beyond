import mongoose from "mongoose";
import fs from "node:fs";
export type User = {
  id: string;
  name: string;
  email: string;
  hash: string;
  version: number;
  xp: number;
  wins: number;
  history: string[];
  results?: {
    game: string;
    win: boolean;
    seconds: number;
    score: number;
    xp: number;
    role: string;
    date: string;
  }[];
  friends: string[];
  blocked: string[];
  requests: string[];
  notes: string[];
  private: boolean;
  banned?: boolean;
  reset?: string;
  expiry?: number;
};
export type Data = {
  users: User[];
  reports: string[];
  hidden: number[];
  matches: number;
  overrides?: import("../../packages/shared/games").Overrides;
  counts?: Record<string, number>;
};
const accounts = mongoose.model(
  "Player",
  new mongoose.Schema<Omit<User, "id"> & { _id: string }>({
    _id: String,
    name: { type: String, unique: true },
    email: { type: String, unique: true },
    hash: String,
    version: Number,
    xp: { type: Number, index: true },
    wins: Number,
    history: [String],
    results: [
      {
        _id: false,
        game: String,
        win: Boolean,
        seconds: Number,
        score: Number,
        xp: Number,
        role: String,
        date: String,
      },
    ],
    friends: [String],
    blocked: [String],
    requests: [String],
    notes: [String],
    private: Boolean,
    banned: Boolean,
    reset: String,
    expiry: Number,
  }),
);
const model = mongoose.model(
  "Platform",
  new mongoose.Schema({ _id: String, data: Object }),
);
import { atlasUri } from "./atlas";
const uri = process.env.TEST_MODE
  ? undefined
  : process.env.MONGO_URI ||
    (process.env.ATLAS_HOST ? atlasUri(process.env.ATLAS_HOST) : undefined);
if (uri) {
  for (let attempt = 0; ; attempt++) {
    try {
      await mongoose.connect(uri);
      break;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (
        attempt >= 2 ||
        !["EBADRESP", "ETIMEOUT", "EAI_AGAIN", "ESERVFAIL"].includes(code ?? "")
      )
        throw error;
      console.warn("Temporary MongoDB DNS failure, retrying");
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
} else if (process.env.NODE_ENV === "production")
  throw Error("MongoDB required");
export const data: Data = (uri
  ? (await model.findById("main"))?.data
  : !process.env.TEST_MODE && fs.existsSync(".data")
    ? JSON.parse(fs.readFileSync(".data", "utf8"))
    : null) ?? { users: [], reports: [], hidden: [], matches: 0 };
if (uri) {
  await accounts.init();
  data.users = (await accounts.find().lean()).map(({ _id, ...fields }) => ({
    ...fields,
    id: _id,
  })) as User[];
}
let queue = Promise.resolve();
export const flushWrites = () => queue;
export function save() {
  if (process.env.TEST_MODE) return;
  if (!uri) {
    fs.writeFileSync(".data", JSON.stringify(data));
    return;
  }
  return (queue = queue.catch(console.error).then(async () => {
    const { users, ...platform } = data;
    if (users.length)
      await accounts.bulkWrite(
        users.map(({ id, ...fields }) => ({
          replaceOne: {
            filter: { _id: id },
            replacement: { _id: id, ...fields },
            upsert: true,
          },
        })),
      );
    await model.updateOne(
      { _id: "main" },
      { data: platform },
      { upsert: true },
    );
  }));
}
