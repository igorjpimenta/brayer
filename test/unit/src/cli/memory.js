import test from "node:test";
import assert from "node:assert/strict";
import { withStore } from "../../../helpers/store.js";
import { runMemory } from "../../../../src/cli/memory.js";

test("memory write, get, search, list and forget", () => withStore(async (store, _dir, dbPath) => {
  const env = { BRAYER_DB: dbPath };
  const written = await runMemory({
    rest: ["write", "--agent", "content-writer", "--key", "voice", "--kind", "profile", "--value", "Direct, no filler.", "--tags", "tone,writing"],
    env,
  });
  assert.match(written.id, /^MEM-/);
  assert.deepEqual(written.tags, ["tone", "writing"]);
  assert.equal(written.harness, "cli");

  const fetched = await runMemory({ rest: ["get", "--agent", "content-writer", "--key", "voice"], env });
  assert.equal(fetched.id, written.id);

  const found = await runMemory({ rest: ["search", "--agent", "content-writer", "--query", "tone"], env });
  assert.equal(found.length, 1);
  assert.equal(found[0].id, written.id);

  const listed = await runMemory({ rest: ["list", "--agent", "content-writer"], env });
  assert.equal(listed.length, 1);

  const forgotten = await runMemory({ rest: ["forget", "--agent", "content-writer", "--key", "voice"], env });
  assert.equal(forgotten.deleted, true);
  assert.equal(store.memory.get({ harness: "cli", agent: "content-writer", key: "voice" }), null);
}));

test("memory requires an agent and a value", () => withStore(async (_store, _dir, dbPath) => {
  const env = { BRAYER_DB: dbPath };
  await assert.rejects(() => runMemory({ rest: ["list"], env }), /--agent/);
  await assert.rejects(
    () => runMemory({ rest: ["write", "--agent", "content-writer"], env }),
    /--value/,
  );
}));
