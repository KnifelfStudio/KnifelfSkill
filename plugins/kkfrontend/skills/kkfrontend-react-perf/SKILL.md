---
name: kkfrontend-react-perf
description: "React and Next.js performance: request waterfalls, bundle size, server rendering, re-renders. Use for data fetching, slow pages, large bundles or a performance review."
---

# React / Next.js performance

Check top-down by priority; the first two categories matter most. Treat them as defaults in new code; in reviews report in `kkreview` format, naming the violated rule. Skip Next.js/RSC-only rules in non-Next.js projects.

## 1. Eliminate waterfalls (critical)

- **Check cheap sync conditions first**: `if (await getFlag() && cond)` → check `cond` first; skip the remote wait if false.
- **Put await in the branch that uses it**, not all at the top before branching.
- **Parallelize independent async work**: `Promise.all`.
- **Start partially dependent work early**: B depends on A, C doesn't — don't `Promise.all([A, C])` then wait for B; run C alongside B (a dependency scheduler like better-all, or grab promises manually first).
- **API routes: start early, await late**: fire all promises first, await at the end.
- **Stream with Suspense boundaries** so slow parts don't block the page.

## 2. Bundle size (critical)

- **No imports from barrel files (index re-exports)**; import concrete modules.
- **Imports and paths statically analyzable**: explicit maps or literal paths, not paths built from variables, else the bundler pulls in many files.
- **Dynamically import heavy components** (`next/dynamic` or `import()`); load feature modules only when enabled.
- **Load analytics/logging third-party scripts after hydration.**
- **Preload on hover/focus** the modules needed next, for perceived speed.

## 3. Server performance (high)

- **Server Actions need in-function authn and authz like API routes**; they are public endpoints (security floor).
- Per-request dedup with `React.cache()`; cross-request caching with LRU.
- **No module-level mutable variables for request data**: SSR runs concurrently in one process, leaking data across users.
- Pass minimal data to client components; don't pass the same data twice under different references (RSC dedupes by reference); sort/filter on the client.
- Hoist static I/O (fonts, logos) to module level.
- Restructure components so data fetching runs in parallel; chain nested fetches per item inside `Promise.all`.
- Non-blocking work (logging, analytics) goes in `after()`.

## 4. Client data fetching (medium-high)

- Auto-dedupe requests with SWR-like tools.
- Dedupe global event listeners; `{ passive: true }` for scroll/touch listeners.
- Version localStorage keys, store only needed fields, wrap reads/writes in try/catch, no sensitive data.

## 5. Re-renders (medium)

- Don't subscribe to state used only in callbacks; read it in the callback.
- Compute render-derivable values directly; **don't sync derived state with effects**; subscribe to derived booleans, not raw values.
- Interaction logic in event handlers, not effects.
- Primitive effect deps; split unrelated deps in one hook.
- Functional `setState` when depending on previous value, keeping callbacks stable.
- Pass a function to `useState` for expensive initial values.
- Extract expensive parts into memo components; hoist non-primitive default params out of components; don't wrap simple primitive computations in `useMemo`.
- **Never define components inside components.**
- `startTransition` for non-urgent updates; `useDeferredValue` to defer expensive renders while input stays responsive.
- High-frequency values that don't affect UI go in refs.

## 6. Rendering (medium)

- Use ternaries for conditional rendering: `{count && <Badge/>}` renders "0" when count is 0.
- `content-visibility: auto` for long lists; hoist static JSX out of components.
- Animate a wrapping div, not the SVG; reduce SVG coordinate precision.
- Content depending on localStorage/cookies (theme etc.): a sync inline script edits the DOM before hydration, avoiding SSR errors and flicker; `suppressHydrationWarning` only for expected mismatches.
- `<Activity>` to keep state of expensive, frequently toggled components.
- Prefer `useTransition` for loading states; preload with React DOM resource hints; `<script>` with `defer` or `async`.

## 7. JavaScript performance (medium-low)

- Batch style changes (toggle a class or `cssText`).
- Build `Map`/`Set` for repeated lookups; cache property access and function results in loops; cache storage reads.
- Merge chained `filter`/`map` into one pass, or `flatMap`.
- Compare lengths first; return early; hoist regexes out of loops.
- Min/max in one loop, not a sort; `toSorted()` for immutable sorts.
- Non-critical work in `requestIdleCallback`.

## 8. Advanced (low)

- Keep `useEffectEvent` functions out of effect dep arrays.
- Store event handlers in refs, or use the useLatest pattern, for stable callbacks.
- App-level init once per load.

## Sources

Distilled from [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/react-best-practices` (Vercel, MIT); rewritten, keeping the original categories and priorities.
