import test from "node:test";
import assert from "node:assert/strict";
import { withStore } from "../../../helpers/store.js";

const scope = { harness: "openclaw", agent: "content-writer" };

test("writes a durable memory and reads it back by key", () => withStore((store) => {
  const memory = store.memory.write({
    ...scope,
    key: "voice",
    kind: "profile",
    value: "Direct, no filler.",
    tags: ["tone", "writing"],
    confidence: 0.9,
    sourceWorkOrderId: "WO-source",
  });

  assert.match(memory.id, /^MEM-/);
  assert.equal(memory.key, "voice");
  assert.equal(memory.kind, "profile");
  assert.equal(memory.value, "Direct, no filler.");
  assert.deepEqual(memory.tags, ["tone", "writing"]);
  assert.equal(memory.confidence, 0.9);
  assert.equal(memory.sourceWorkOrderId, "WO-source");
  assert.deepEqual(store.memory.get({ ...scope, key: "voice" }), memory);
  assert.deepEqual(store.memory.get({ ...scope, id: memory.id }), memory);
}));

test("omitting the key appends a note instead of overwriting", () => withStore((store) => {
  const first = store.memory.write({ ...scope, value: "first note" });
  const second = store.memory.write({ ...scope, value: "second note" });

  assert.notEqual(first.key, second.key);
  assert.equal(store.memory.list(scope).length, 2);
}));

test("writing the same key corrects the existing fact in place", () => withStore((store) => {
  const first = store.memory.write({ ...scope, key: "timezone", value: "UTC" });
  const second = store.memory.write({ ...scope, key: "timezone", value: "America/Sao_Paulo" });

  assert.equal(second.id, first.id);
  assert.equal(second.createdAt, first.createdAt);
  assert.equal(second.value, "America/Sao_Paulo");
  assert.equal(store.memory.list(scope).length, 1);
}));

test("search matches key, value and tags", () => withStore((store) => {
  store.memory.write({ ...scope, key: "voice", value: "Direct, no filler.", tags: ["tone"] });
  store.memory.write({ ...scope, key: "timezone", value: "America/Sao_Paulo", tags: ["schedule"] });

  assert.deepEqual(store.memory.search({ ...scope, query: "voice" }).map((m) => m.key), ["voice"]);
  assert.deepEqual(store.memory.search({ ...scope, query: "filler" }).map((m) => m.key), ["voice"]);
  assert.deepEqual(store.memory.search({ ...scope, query: "schedule" }).map((m) => m.key), ["timezone"]);
}));

test("search treats % and _ literally", () => withStore((store) => {
  store.memory.write({ ...scope, key: "discount", value: "100% coverage" });
  store.memory.write({ ...scope, key: "other", value: "no match" });

  assert.deepEqual(store.memory.search({ ...scope, query: "100%" }).map((m) => m.key), ["discount"]);
  assert.equal(store.memory.search({ ...scope, query: "%" }).length, 1);
}));

test("memory is scoped to harness and agent", () => withStore((store) => {
  store.memory.write({ ...scope, key: "voice", value: "mine" });

  assert.equal(store.memory.get({ harness: "openclaw", agent: "tester", key: "voice" }), null);
  assert.equal(store.memory.get({ harness: "opencode", agent: "content-writer", key: "voice" }), null);
  assert.equal(store.memory.get({ ...scope, key: "voice" }).value, "mine");
}));

test("forget removes only a memory in the calling scope", () => withStore((store) => {
  store.memory.write({ ...scope, key: "voice", value: "mine" });

  assert.deepEqual(store.memory.forget({ harness: "openclaw", agent: "tester", key: "voice" }), {
    deleted: false,
    memory: null,
  });
  const deleted = store.memory.forget({ ...scope, key: "voice" });
  assert.equal(deleted.deleted, true);
  assert.equal(deleted.memory.key, "voice");
  assert.equal(store.memory.get({ ...scope, key: "voice" }), null);
}));

test("refuses invalid memory input", () => withStore((store) => {
  assert.throws(() => store.memory.write({ ...scope, value: "   " }), /value is required/);
  assert.throws(() => store.memory.write({ ...scope, value: "x", kind: "rumor" }), /invalid memory kind/);
  assert.throws(() => store.memory.write({ ...scope, value: "x", confidence: 2 }), /between 0 and 1/);
  assert.throws(() => store.memory.write({ ...scope, value: "x", tags: "tone" }), /tags must be an array/);
  assert.throws(() => store.memory.get({ harness: "openclaw", agent: "content-writer" }), /id or key is required/);
  assert.throws(() => store.memory.list({ agent: "content-writer" }), /harness is required/);
}));
