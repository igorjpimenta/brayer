# Memory

Durable knowledge that belongs to an **agent**, not to a work order.

A checkpoint tells the next attempt where the work stopped. Memory tells the
agent what it has learned across every order it has ever worked: a writing
voice, a preference, a profile fact, a procedure worth repeating.

## Scope

Memory is keyed `harness + agent` — for example `openclaw:content-writer`.
The session is deliberately excluded: a new session for the same agent sees the
same memories. The order is excluded too: approving, rejecting or cancelling an
order never deletes the agent's knowledge. `sourceWorkOrderId` is provenance
only, not a foreign key, so deleting an order cannot delete a fact learned while
working it.

Every MCP call is scoped to the caller's stamped identity. There is no
cross-agent read or write: `tester` cannot see `content-writer`'s memory, and a
write to a different key in the same scope cannot be forged without that
agent's identity.

## Kinds

| Kind | Use |
| --- | --- |
| `fact` | Stable truth: timezone, repository layout, a constraint |
| `preference` | How the user or agent wants work done |
| `profile` | Voice, bio, portfolio, persona material |
| `procedure` | A repeatable recipe worth remembering |
| `note` | Anything that does not fit the other kinds |

## Write semantics

- **With a key** — upsert. `brayer_memory_write { key: "timezone", value: "…" }`
  creates the fact, and a later write with the same key corrects it in place.
  The row keeps its id and `createdAt`; `value`, `kind`, `tags`, `confidence`
  and `updatedAt` change. This is what prevents a memory store from filling
  with stale copies of the same fact.
- **Without a key** — append. Brayer generates a `note-…` key, so every note is
  a distinct memory.

Tags are an optional string array and are searchable. `confidence` is optional
and must be between `0` and `1`. `sourceOrderId` records which order produced
the memory without tying its lifetime to that order.

## Read semantics

| Tool | Behavior |
| --- | --- |
| `brayer_memory_get` | One row by `id` or `key` |
| `brayer_memory_search` | Case-insensitive substring over `key`, `value` and tags; `%` and `_` are literal |
| `brayer_memory_list` | Newest first, optionally filtered by kind |
| `brayer_memory_forget` | Hard delete by `id` or `key`; `deleted: false` when the scope has no such row |

An empty search query falls back to the newest memories.

## CLI

The CLI addresses a scope explicitly because it has no harness identity. The
default harness is `cli`; pass `--harness` to target a real agent scope.

```sh
brayer memory write  --agent content-writer --key voice --kind profile \
                     --value "Direct, no filler." --tags tone,writing
brayer memory get    --agent content-writer --key voice
brayer memory search --agent content-writer --query tone
brayer memory list   --agent content-writer
brayer memory forget --agent content-writer --key voice
```

To write into the scope an OpenClaw agent actually reads:

```sh
brayer memory write --harness openclaw --agent content-writer \
                    --key voice --value "Direct, no filler."
```

## Memory is not a checkpoint

| | Checkpoint | Memory |
| --- | --- | --- |
| Scope | One order + one attempt | One harness + agent |
| Lifetime | Per attempt, versioned with the order | Until corrected or forgotten |
| Content | Goal, state object, summary, confidence, resume recipe, tree hash | Keyed facts, preferences, profiles, procedures, notes |
| Write gate | Requires a running attempt | Independent of any attempt |
| Purpose | Resume work | Know things |
| Deleted with the order | Yes | No |

Both are structured and both avoid replaying a transcript, but they answer
different questions. A checkpoint is lossy on purpose — it keeps just enough to
continue. Memory is durable on purpose — it keeps what should still be true
next month.

## Memory is not lossless context

A context engine such as lossless-claw persists and summarizes the
**conversation**. Memory persists **facts**. Lossless can answer “what did we
say in this session?”; memory answers “what does this agent know?”. Lossless is
bounded by a conversation and its summaries; memory is bounded by the agent and
survives the conversation entirely.

The three layers compose:

- **Lossless** — the conversation, summarized but recoverable.
- **Brayer checkpoint** — the work, reduced to a resumable state.
- **Brayer memory** — the agent, durable across both.
