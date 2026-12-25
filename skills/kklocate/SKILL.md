---
name: kklocate
description: "Find code fast with a local code graph: definition, references, callers, impact. Use for \"where is\", \"who calls\", \"what breaks if I change\", or to trace an error or UI text to its code."
argument-hint: "[symbol | error or UI text]"
---

# Find code fast

## Tool: kkgraph

`kkgraph.js` in this skill's dir is a zero-dependency local code graph; needs only `node`. The first query in a project builds the index (about a second per thousand files); later queries reparse only changed files, no manual sync. The index lives in `.kkgraph/` at the project root with its own `.gitignore`, so it stays out of git.

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/kklocate/kkgraph.js" explore <query>
```

Claude Code substitutes `${CLAUDE_PLUGIN_ROOT}`. If it stays literal (Codex, omp), use the absolute path of `kkgraph.js` in this skill's dir. Defaults to the git repo of the current dir; others via `--root <dir>`.

| Command | Use |
|------|------|
| `explore <name>` | Default. One call gives definition with numbered source, all references (marked with the enclosing function), project symbols it uses, and the impact of changing it. Names may be `Class.method` |
| `explore "<text>"` | Literal search for errors, logs, UI copy, API paths; marks the enclosing function |
| `find <keywords>` | Fuzzy symbol search by name, several words OK, e.g. `find login view model` |
| `refs` / `callees` / `impact <name>` | Just references / symbols it uses / impact (`--depth` sets levels) |
| `status` / `index` | Index status / force rebuild |

Long output: add `--limit 10`.

## Locate ladder

Top-down, stop when found:

1. Have an error, log line, UI text or API path: `explore "that text"`; literal is most precise.
2. Know or can guess the name: `explore <name>`; unsure of the name: `find <keywords>`.
3. From the entry point, follow `refs` up to callers or `callees` down until you reach the code to change.
4. Only if 1–3 fail: search the repo with what the host has, Grep and Glob tools or `rg`, `grep`, `find` in the shell (Claude Code on macOS and Linux has only the shell ones by default), or read the directory layout.
   The Glob tool has no case flag; for case-insensitive search use Grep or `grep` with `-i`.

- explore's source is the file's current content with line numbers; use it directly instead of Reading the same range again. Read omitted parts by the line numbers it gives.
- Report locations as `file:line`.
- Run `impact` before changing code and put the callers to update into the plan; this is the seven-step ladder's "list every place the change must touch".

## Subagents

The graph only helps when someone queries it. Query kkgraph yourself first; when you need many files read and summarized, dispatch a read-only Explore subagent and put the commands above (with the real absolute path) and the names to look up in its task, so it queries the graph before reading files.

## Limits

- Symbols come from regexes, no type inference: same-named methods list several definitions; overloads, dynamic dispatch, reflection and annotation-generated calls are invisible. References use whole-word search and may include comments and unrelated same-named things. When unsure, read the source.
- Supports Kotlin, Java, C#, Dart, Scala, Swift, C/C++/Objective-C, JS/TS (incl. Vue, Svelte files), Go, Rust, PHP, Python, Ruby, and Android XML resources (`string` etc. names, `@+id`, Manifest components). Other files are reachable via literal search.
- Files over 1MB and minified single-line files aren't indexed.
- References use `git grep`; outside git it scans indexed files, slower.
- With LSP tools (Claude Code with an official language-server plugin and the server installed locally), when you already know the exact location and need precise go-to-definition or references, LSP is more accurate; finding by name or text and impact still use kkgraph.

## Source

Ideas from [codegraph](https://github.com/colbymchenry/codegraph) (Colby McHenry, MIT): a prebuilt symbol index, one query returning source, call relations and impact, incremental updates on file change. Code rewritten from scratch, zero-dependency.
