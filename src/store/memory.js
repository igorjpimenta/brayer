import { newMemoryId } from "../ids.js";
import { MEMORY_KINDS } from "../schema.js";
import { jsonOut, now } from "./util.js";
import { rowMemory } from "./rows.js";

const MAX_LIMIT = 500;

function cleanLimit(limit) {
  if (limit == null) return 50;
  if (!Number.isInteger(limit) || limit < 1) throw new Error("limit must be a positive integer");
  return Math.min(limit, MAX_LIMIT);
}

function cleanScope({ harness, agent } = {}) {
  if (typeof harness !== "string" || !harness.trim()) throw new Error("harness is required");
  if (typeof agent !== "string" || !agent.trim()) throw new Error("agent is required");
  return { harness: harness.trim(), agent: agent.trim() };
}

function cleanTags(tags) {
  if (tags == null) return null;
  if (!Array.isArray(tags)) throw new Error("tags must be an array of strings");
  const out = [];
  for (const tag of tags) {
    if (typeof tag !== "string" || !tag.trim()) throw new Error("tags must be non-empty strings");
    const value = tag.trim();
    if (!out.includes(value)) out.push(value);
  }
  return out.length ? out : null;
}

function likeEscape(value) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createMemoryApi({ db }) {
  const memoryApi = {
    get({ harness, agent, id, key } = {}) {
      const scope = cleanScope({ harness, agent });
      if (!id && !key) throw new Error("id or key is required");
      const row = id
        ? db.prepare("SELECT * FROM memories WHERE id=? AND harness=? AND agent=?").get(id, scope.harness, scope.agent)
        : db.prepare("SELECT * FROM memories WHERE key=? AND harness=? AND agent=?").get(key, scope.harness, scope.agent);
      return rowMemory(row);
    },

    list({ harness, agent, kind = null, limit } = {}) {
      const scope = cleanScope({ harness, agent });
      if (kind != null && !MEMORY_KINDS.includes(kind)) throw new Error(`invalid memory kind: ${kind}`);
      const args = [scope.harness, scope.agent];
      let sql = "SELECT * FROM memories WHERE harness=? AND agent=?";
      if (kind) { sql += " AND kind=?"; args.push(kind); }
      sql += " ORDER BY updated_at DESC, rowid DESC LIMIT ?";
      args.push(cleanLimit(limit));
      return db.prepare(sql).all(...args).map(rowMemory);
    },

    search({ harness, agent, query, kind = null, limit } = {}) {
      const scope = cleanScope({ harness, agent });
      if (typeof query !== "string") throw new Error("query is required");
      if (kind != null && !MEMORY_KINDS.includes(kind)) throw new Error(`invalid memory kind: ${kind}`);

      const q = query.trim();
      if (!q) return memoryApi.list({ harness, agent, kind, limit });

      const pattern = `%${likeEscape(q)}%`;
      const args = [scope.harness, scope.agent, pattern, pattern, pattern];
      let sql = `
        SELECT * FROM memories
         WHERE harness=? AND agent=?
           AND (key LIKE ? ESCAPE '\\' OR value LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\')
      `;
      if (kind) { sql += " AND kind=?"; args.push(kind); }
      sql += " ORDER BY updated_at DESC, rowid DESC LIMIT ?";
      args.push(cleanLimit(limit));
      return db.prepare(sql).all(...args).map(rowMemory);
    },

    write({
      harness,
      agent,
      key = null,
      kind = "fact",
      value,
      tags = null,
      confidence = null,
      sourceWorkOrderId = null,
    } = {}) {
      const scope = cleanScope({ harness, agent });
      if (!MEMORY_KINDS.includes(kind)) throw new Error(`invalid memory kind: ${kind}`);
      if (typeof value !== "string" || !value.trim()) throw new Error("value is required");
      if (confidence != null && (typeof confidence !== "number" || confidence < 0 || confidence > 1)) {
        throw new Error("confidence must be between 0 and 1");
      }
      if (sourceWorkOrderId != null && (typeof sourceWorkOrderId !== "string" || !sourceWorkOrderId.trim())) {
        throw new Error("sourceWorkOrderId must be a non-empty string");
      }

      const hasKey = key != null;
      if (hasKey && (typeof key !== "string" || !key.trim())) throw new Error("key must be a non-empty string");
      const memoryId = newMemoryId();
      const resolvedKey = hasKey ? key.trim() : `note-${Date.now()}-${memoryId.slice(4)}`;
      const t = now();

      db.prepare(`
        INSERT INTO memories(id, harness, agent, key, kind, value, tags, confidence, source_work_order_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(harness, agent, key) DO UPDATE SET
          kind=excluded.kind,
          value=excluded.value,
          tags=excluded.tags,
          confidence=excluded.confidence,
          source_work_order_id=excluded.source_work_order_id,
          updated_at=excluded.updated_at
      `).run(
        memoryId, scope.harness, scope.agent, resolvedKey, kind, value.trim(), jsonOut(cleanTags(tags)),
        confidence, sourceWorkOrderId?.trim() ?? null, t, t
      );

      return memoryApi.get({ ...scope, key: resolvedKey });
    },

    forget({ harness, agent, id, key } = {}) {
      const scope = cleanScope({ harness, agent });
      if (!id && !key) throw new Error("id or key is required");
      const memory = memoryApi.get({ ...scope, id, key });
      if (!memory) return { deleted: false, memory: null };
      db.prepare("DELETE FROM memories WHERE id=? AND harness=? AND agent=?").run(memory.id, scope.harness, scope.agent);
      return { deleted: true, memory };
    },
  };

  return memoryApi;
}
