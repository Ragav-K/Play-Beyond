import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { atlasUri } from "../apps/api/atlas.ts";
const id = process.env.PB_PROBE;
if (!id) {
  const key = randomUUID();
  for (const action of ["write", "read"]) {
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", process.argv[1], action],
      { env: { ...process.env, PB_PROBE: key }, stdio: "inherit" },
    );
    assert.equal(result.status, 0);
  }
} else {
  try {
    await mongoose.connect(atlasUri("playbeyond.qijv88p.mongodb.net"), {
      serverSelectionTimeoutMS: 12000,
    });
    const db = mongoose.connection.db;
    assert.equal(db.databaseName, "play_beyond");
    const collection = db.collection("players");
    if (process.argv[2] === "write") {
      await collection.insertOne({
        _id: id,
        name: id,
        email: id + "@example.invalid",
        xp: 65,
        private: true,
      });
      console.log("Atlas majority write passed");
    } else {
      const player = await collection.findOne({ _id: id });
      assert.equal(player.xp, 65);
      assert.equal(
        (await collection.deleteOne({ _id: id, name: id })).deletedCount,
        1,
      );
      console.log("Separate process read and probe removal passed");
    }
  } catch (e) {
    console.error(
      e.name,
      e.code,
      e.message.replace(/mongodb[^ ]*:\/\/[^ ]*/g, "[redacted]").slice(0, 260),
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
