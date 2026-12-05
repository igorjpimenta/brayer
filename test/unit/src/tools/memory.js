import test from "node:test";
import assert from "node:assert/strict";
import { identity, withClient } from "../../../helpers/mcp.js";

test("writes and reads a durable memory over MCP", () => withClient(async ({ client }) => {
  const written = await client.callTool({
    name: "brayer_memory_write",
    arguments: { ...identity, key: "voice", kind: "profile", value: "Direct, no filler.", tags: ["tone"] },
  });
  assert.equal(written.isError, undefined);
  const memory = JSON.parse(written.content[0].text).memory;
  assert.match(memory.id, /^MEM-/);
  assert.equal(memory.value, "Direct, no filler.");

  const fetched = await client.callTool({
    name: "brayer_memory_get",
    arguments: { ...identity, key: "voice" },
  });
  assert.equal(JSON.parse(fetched.content[0].text).memory.id, memory.id);
}));

test("memory survives a new session for the same agent", () => withClient(async ({ client }) => {
  await client.callTool({
    name: "brayer_memory_write",
    arguments: { ...identity, key: "timezone", value: "America/Sao_Paulo" },
  });

  const later = await client.callTool({
    name: "brayer_memory_get",
    arguments: { brayer_agent: "worker", brayer_session: "s2", key: "timezone" },
  });
  assert.equal(JSON.parse(later.content[0].text).memory.value, "America/Sao_Paulo");
}));

test("memory is not visible to another agent", () => withClient(async ({ client }) => {
  await client.callTool({
    name: "brayer_memory_write",
    arguments: { ...identity, key: "secret", value: "worker only" },
  });

  const other = await client.callTool({
    name: "brayer_memory_get",
    arguments: { brayer_agent: "tester", brayer_session: "s1", key: "secret" },
  });
  assert.equal(other.isError, true);
  assert.match(other.content[0].text, /memory not found/);
}));

test("searches and forgets memory over MCP", () => withClient(async ({ client }) => {
  await client.callTool({
    name: "brayer_memory_write",
    arguments: { ...identity, key: "voice", value: "Direct, no filler.", tags: ["tone"] },
  });

  const found = await client.callTool({
    name: "brayer_memory_search",
    arguments: { ...identity, query: "tone" },
  });
  const body = JSON.parse(found.content[0].text);
  assert.equal(body.count, 1);
  assert.equal(body.memories[0].key, "voice");

  const forgotten = await client.callTool({
    name: "brayer_memory_forget",
    arguments: { ...identity, key: "voice" },
  });
  assert.equal(JSON.parse(forgotten.content[0].text).deleted, true);
}));
