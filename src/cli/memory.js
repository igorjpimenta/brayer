import { createStore } from "../store.js";
import { flagMap } from "./args.js";

function tagsOf(value) {
  if (value == null) return null;
  return String(value).split(",").map((tag) => tag.trim()).filter(Boolean);
}

export async function runMemory({ rest = [], env = process.env, logger = console } = {}) {
  const [sub, ...memoryArgs] = rest;
  const values = flagMap(memoryArgs);
  const store = createStore({ dbPath: env.BRAYER_DB || undefined });
  const harness = values.harness ?? env.BRAYER_HARNESS ?? "cli";
  try {
    if (!values.agent) throw new Error("brayer: memory requires --agent");
    const scope = { harness, agent: values.agent };

    if (sub === "write") {
      if (!values.value) throw new Error("brayer: memory write requires --value");
      const memory = store.memory.write({
        ...scope,
        key: values.key ?? null,
        kind: values.kind ?? "fact",
        value: values.value,
        tags: tagsOf(values.tags),
        confidence: values.confidence === undefined ? null : Number(values.confidence),
        sourceWorkOrderId: values["source-order"] ?? null,
      });
      console.log(JSON.stringify({ memory }, null, 2));
      return memory;
    }

    if (sub === "get") {
      if (!values.id && !values.key) throw new Error("brayer: memory get requires --id or --key");
      const memory = store.memory.get({ ...scope, id: values.id, key: values.key });
      if (!memory) throw new Error("brayer: memory not found");
      console.log(JSON.stringify({ memory }, null, 2));
      return memory;
    }

    if (sub === "search") {
      if (values.query === undefined) throw new Error("brayer: memory search requires --query");
      const memories = store.memory.search({
        ...scope,
        query: values.query,
        kind: values.kind ?? null,
        limit: values.limit === undefined ? undefined : Number(values.limit),
      });
      console.log(JSON.stringify({ memories, count: memories.length }, null, 2));
      return memories;
    }

    if (sub === "list") {
      const memories = store.memory.list({
        ...scope,
        kind: values.kind ?? null,
        limit: values.limit === undefined ? undefined : Number(values.limit),
      });
      console.log(JSON.stringify({ memories, count: memories.length }, null, 2));
      return memories;
    }

    if (sub === "forget") {
      if (!values.id && !values.key) throw new Error("brayer: memory forget requires --id or --key");
      const result = store.memory.forget({ ...scope, id: values.id, key: values.key });
      console.log(JSON.stringify(result, null, 2));
      return result;
    }

    throw new Error("brayer: memory requires write, get, search, list or forget");
  } finally {
    store.close();
  }
}
