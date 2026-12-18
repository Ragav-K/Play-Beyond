import mongoose from "mongoose";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
const uri = "mongodb://127.0.0.1:27017/playbeyond_stage1_check";
const id = process.env.CHECK_ID;
if (!id) {
  const key = randomUUID();
  for (const action of ["write", "read"]) {
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", process.argv[1], action],
      {
        env: { ...process.env, CHECK_ID: key, MONGO_URI: uri },
        stdio: "inherit",
      },
    );
    assert.equal(result.status, 0);
  }
} else {
  const { data, save } = await import("../apps/api/store.ts");
  const model = mongoose.model("Player");
  if (process.argv[2] === "write") {
    data.users.push({
      id,
      name: id,
      email: id + "@example.invalid",
      xp: 65,
      wins: 1,
      version: 0,
      hash: "disabled",
      friends: [],
      notes: [],
      history: ["test"],
      requests: [],
      blocked: [],
      private: true,
    });
    await save();
  } else {
    const player = data.users.find((x) => x.id === id);
    assert.equal(player.xp, 65);
    assert.deepEqual(player.history, ["test"]);
    console.log(
      "Restart persistence passed",
      Object.keys(await model.listIndexes()).length,
      "indexes",
    );
    await model.deleteOne({ _id: id });
  }
  await mongoose.disconnect();
}
