---
name: kkfrontend-react-perf
description: "React and Next.js performance: request waterfalls, bundle size, server rendering, re-renders. Use for data fetching, slow pages, large bundles or a performance review."
---

# React / Next.js performance

Check top-down by priority; the first two categories matter most. Treat them as defaults in new code; in reviews report in `kkreview` format, naming the violated rule. Skip Next.js/RSC-only rules in non-Next.js projects.

## 0. Versions first

Read the resolved versions of `react`, `next`, the bundler and the data library, then use only what they have:

| Feature | Needs |
|------|------|
| `ref` as a prop, `use(Context)`, resource hints (`preload`, `preconnect` from `react-dom`) | React 19 |
| `<Activity>`, `useEffectEvent` | React 19.2 |
| Hand-written `memo`, `useMemo`, `useCallback` unnecessary by default | React Compiler enabled in the build (React 17+) |
| `React.cache()` | Server Components only |
| `after()` | Next.js 15.1 |
| Cross-request cache | Next.js 16 with Cache Components: `use cache`; earlier: `unstable_cache`; elsewhere: the project's cache |

Feature or library not listed: check its docs for the installed version.

## 1. Eliminate waterfalls (critical)

- **Check cheap sync conditions first**: `if (await getFlag() && cond)` → check `cond` first; skip the remote wait if false.
- **Put await in the branch that uses it**, not all at the top before branching.
- **Parallelize independent async work**: `Promise.all`.
- **Start partially dependent work early**: B depends on A, C doesn't — don't `Promise.all([A, C])` then wait for B; run C alongside B (a dependency scheduler like better-all, or grab promises manually first).
- **API routes: start early, await late**: fire all promises first, await at the end.
- **Stream with Suspense boundaries** so slow parts don't block the page.

## 2. Bundle size (critical)

- **Barrel files (index re-exports)** can pull in the whole library. Next.js 13.5+: keep normal imports, `optimizePackageImports` rewrites them; popular libraries are on the default list, add others in the config. Other bundlers: measure with a bundle analyzer, then import the concrete module if the package exports that path with types (some, like `lucide-react`, have no types on deep paths).
- **Imports and paths statically analyzable**: explicit maps or literal paths, not paths built from variables, else the bundler may include every file that could match.
- **Dynamically import heavy components** (`next/dynamic` or `import()`); load feature modules only when enabled.
- **Load analytics/logging third-party scripts after hydration.**
- **Preload on hover/focus** the modules needed next, for perceived speed.

## 3. Server performance (high)

- **Server Actions need in-function authn and authz like API routes**; they are public endpoints (security floor).
- Per-request dedup with `React.cache()`; `fetch` GETs with the same URL and options are already deduped during a render in Next.js. Cross-request: section 0; an in-process LRU only where one long-lived process serves the requests.
- **No module-level mutable variables for request data**: SSR runs concurrently in one process, leaking data across users.
- Pass minimal data to client components.
- Hoist static I/O (fonts, logos) to module level.
- Restructure components so data fetching runs in parallel; chain nested fetches per item inside `Promise.all`.
- Non-blocking work (logging, analytics) goes in `after()`.

## 4. Client data fetching (medium-high)

- Dedupe and cache requests with the library already installed (TanStack Query, SWR, RTK Query, Apollo, the framework's loader), its way; don't add a second one.
- Dedupe global event listeners; `{ passive: true }` for `touchstart`, `touchmove` and `wheel` listeners that never call `preventDefault()`. `scroll` can't be cancelled, so it gains nothing.
- Version localStorage keys, store only needed fields, wrap reads/writes in try/catch, no sensitive data.

## 5. Re-renders (medium)

- Don't subscribe to state used only in callbacks; read it in the callback.
- Compute render-derivable values directly; **don't sync derived state with effects**; subscribe to derived booleans, not raw values.
- Interaction logic in event handlers, not effects.
- Primitive effect deps; split unrelated deps in one hook.
- Functional `setState` when depending on previous value, keeping callbacks stable.
- Pass a function to `useState` for expensive initial values.
- React Compiler off: extract expensive parts into memo components; hoist non-primitive default params out of components; don't wrap simple primitive computations in `useMemo`.
- **Never define components inside components.**
- `startTransition` for non-urgent updates; `useDeferredValue` to defer expensive renders while input stays responsive.
- High-frequency values that don't affect UI go in refs.

## 6. Rendering (medium)

- Use ternaries for conditional rendering: `{count && <Badge/>}` renders "0" when count is 0.
- `content-visibility: auto` with `contain-intrinsic-size` for long lists (Safari 26+, ignored harmlessly before); hoist static JSX out of components when React Compiler is off.
- Content depending on localStorage/cookies (theme etc.): a sync inline script edits the DOM before hydration, avoiding SSR errors and flicker; `suppressHydrationWarning` only for expected mismatches.
- `<Activity>` (React 19.2+) to keep state of expensive, frequently toggled components.
- Prefer `useTransition` for loading states; preload with React DOM resource hints; `<script>` with `defer` or `async`.

## 7. JavaScript performance (medium-low)

- Batch style changes (toggle a class or `cssText`).
- Build `Map`/`Set` for repeated lookups.
- Merge chained `filter`/`map` into one pass, or `flatMap`.
- Compare lengths first; return early; hoist regexes out of loops.
- Min/max in one loop, not a sort; `toSorted()` for immutable sorts (browsers since mid-2023; else copy and sort).
- Non-critical work in `requestIdleCallback`, with a `setTimeout` fallback: Safari doesn't ship it.

## 8. Advanced (low)

- Keep `useEffectEvent` functions out of effect dep arrays.
- Store event handlers in refs, or use the useLatest pattern, for stable callbacks.
- App-level init once per load.

## Sources

Distilled from [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/react-best-practices` (Vercel, MIT); rewritten, keeping the original categories and priorities. Version notes checked against the React, Next.js and MDN docs.
