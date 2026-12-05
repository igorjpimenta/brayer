import * as z from "zod/v4-mini";
import { MEMORY_KINDS } from "../schema.js";
import { identityShape } from "./shared.js";

function scope(identity) {
  return { harness: identity.harness, agent: identity.agent };
}

export const memoryDefs = [
  {
    name: "brayer_memory_write",
    description:
      "Remember a durable fact for this agent. Scoped to harness+agent, so it survives sessions and orders. Omit key to append a note; pass a key to create or correct the same fact in place.",
    shape: {
      ...identityShape,
      key: z.optional(z.string()),
      kind: z.optional(z.enum(MEMORY_KINDS)),
      value: z.string(),
      tags: z.optional(z.array(z.string())),
      confidence: z.optional(z.number()),
      sourceOrderId: z.optional(z.string()),
    },
  },
  {
    name: "brayer_memory_get",
    description:
      "Read one durable memory by id or key. Read-only and scoped to the calling agent.",
    shape: {
      ...identityShape,
      id: z.optional(z.string()),
      key: z.optional(z.string()),
    },
  },
  {
    name: "brayer_memory_search",
    description:
      "Search this agent's durable memory by key, value or tag. An empty query lists the newest memories. Read-only.",
    shape: {
      ...identityShape,
      query: z.string(),
      kind: z.optional(z.enum(MEMORY_KINDS)),
      limit: z.optional(z.int()),
    },
  },
  {
    name: "brayer_memory_list",
    description: "List this agent's durable memories, newest first. Read-only.",
    shape: {
      ...identityShape,
      kind: z.optional(z.enum(MEMORY_KINDS)),
      limit: z.optional(z.int()),
    },
  },
  {
    name: "brayer_memory_forget",
    description:
      "Delete one durable memory by id or key. Returns deleted:false when the calling agent has no such memory.",
    shape: {
      ...identityShape,
      id: z.optional(z.string()),
      key: z.optional(z.string()),
    },
  },
];

export const memoryHandlers = {
  brayer_memory_write({ store, args, identity }) {
    const memory = store.memory.write({
      ...scope(identity),
      key: args.key ?? null,
      kind: args.kind ?? "fact",
      value: args.value,
      tags: args.tags ?? null,
      confidence: args.confidence ?? null,
      sourceWorkOrderId: args.sourceOrderId ?? null,
    });
    return { memory };
  },

  brayer_memory_get({ store, args, identity }) {
    const memory = store.memory.get({
      ...scope(identity),
      id: args.id,
      key: args.key,
    });
    if (!memory) throw new Error("memory not found");
    return { memory };
  },

  brayer_memory_search({ store, args, identity }) {
    const memories = store.memory.search({
      ...scope(identity),
      query: args.query,
      kind: args.kind ?? null,
      limit: args.limit,
    });
    return { memories, count: memories.length };
  },

  brayer_memory_list({ store, args, identity }) {
    const memories = store.memory.list({
      ...scope(identity),
      kind: args.kind ?? null,
      limit: args.limit,
    });
    return { memories, count: memories.length };
  },

  brayer_memory_forget({ store, args, identity }) {
    return store.memory.forget({
      ...scope(identity),
      id: args.id,
      key: args.key,
    });
  },
};
