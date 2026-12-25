---
name: kkandroid-compose-perf
description: "Diagnose and fix Jetpack Compose performance: stability, recomposition, lazy lists, layout, animation. Use for jank, dropped frames or too many recompositions."
---

# Compose performance

Existing code: start from what runs every frame, prove each finding, drop the rest. The rules in sections 1–7 are for writing new code and for looking up a fix. **Breaking a rule is not a finding**; only the proof in step 3 makes it one.

## Existing code: find, prove, rank

### Step 1. List the hot paths

Hot = runs per frame or per scrolled item: animation, scroll, drag, focus move, fast-ticking state. Grep for `animate*AsState`, `Animatable`, `updateTransition`, scroll and drag state, progress lambdas (`() -> Float`), lazy lists. Something that runs once per screen, click or data load is cold.

### Step 2. For each fast-changing value, open every read and name its phase

| Where the value is used | Phase | Cost per change |
|------|------|------|
| Composable body, or an argument taking a plain value: `Modifier.alpha(x)`, `.size(x)`, `.offset(x = x)`, `PaddingValues(start = x)`, `myGlow(shape, x)` | Composition | nearest restart scope recomposes, then layout and draw |
| Inside `layout { }`, `offset { }`, a measure policy | Layout | re-measure or re-place, no recomposition |
| Inside `drawBehind { }`, `drawWithContent { }`, `onDrawBehind { }`, `Canvas { }` | Draw | that layer is re-recorded |
| Inside `graphicsLayer { }` | Layer properties | neither recomposition nor re-recording |

- **`val x by state` and `state.value` are the same read.** `by` is inlined to `.value` where `x` is *used*, not where it is declared. Replacing one with the other changes nothing and is never a fix.
- `Row`, `Column` and `Box` are inline and have no restart scope: a read in their content recomposes the enclosing function. Lazy items and `BoxWithConstraints` content have their own.
- A draw lambda re-runs only when its nearest layer is re-recorded: state read in draw, a size change, or other content in that layer redrawn. Moving a node with `offset { }` or changing `graphicsLayer { }` alpha/scale does not re-run it.

### Step 3. Prove it, or drop it

A finding needs all four, from code you opened:

1. **Trigger**: which interaction, how often (per frame, per item, once).
2. **Now**: `file:line` of the read or allocation, and its phase.
3. **After**: which phase or work stops running. If the same phases run equally often before and after, it is a no-op: delete it, don't file it as low priority.
4. **Same behavior**: values, timing, first frame, focus, scroll range, modifier order.

**No findings is a valid result.** Say which hot paths you checked and why they are already fine. Never pad a report or plan with cold or no-op items.

Usual false findings:

| Looks like a problem | Why it isn't |
|------|------|
| `by` delegate read inside `layout { }`, `offset { }`, `graphicsLayer { }` | already deferred |
| A list or parent recomposes when the selected or focused item changes | with Strong Skipping, items whose arguments are equal skip; only the changed ones run |
| No `contentType` on a list with one item layout | `null` equals `null`, slots are already reused; a constant changes nothing |
| `Brush` or `Path` built in a `drawBehind` whose layer isn't redrawn per frame | runs once per size |
| `remember` around a `map` of a few items, a gradient, a shape, in a scope that recomposes once per click or focus change | cold; `remember` has its own cost |
| `onGloballyPositioned` that doesn't fire per frame | cold; the swap changes timing |

### Step 4. Fix the hot read, even when an API takes a plain value

"Don't change behavior" rules out different pixels, timing or focus. It does not rule out an additive change, so don't park the hottest item under "won't do" before trying these:

- **Shared helper takes a `Float`** (`myGlow(shape, fraction: Float)`): add an overload taking `() -> Float` that reads in draw, and move only the hot callers. Other screens keep the old one. Where the old one returned `this` at 0, draw nothing.
- **Animated `contentPadding`**: lazy lists read it while measuring (checked in foundation 1.10.6), not in composition. Pass one remembered `PaddingValues` object whose `calculate*Padding` functions read the `State`; scroll range and resting position stay the same, recomposition stops. Map start/end through `LayoutDirection`.
- **No deferred form exists** (e.g. animated `border` width): draw it in `drawWithContent` with the same geometry.
- **Full-screen fade**: layer alpha between 0 and 1 renders through an offscreen buffer every frame. If the layer holds a single draw, `compositingStrategy = CompositingStrategy.ModulateAlpha` gives the same pixels without it. Not for overlapping content.

Still blocked? Keep it at the top of the report as the main cost, with what blocks it and what unblocking takes.

### Swaps that look equivalent but aren't

| Swap | What changes |
|------|------|
| `onGloballyPositioned` → `onPlaced` | `onPlaced` runs during placement, before children are placed, and not when only an ancestor moves; the other runs after the whole layout pass |
| `DisposableEffect(key)` with empty `onDispose` → `SideEffect { }` | without a key it runs on every recomposition; repeats focus requests and logging |
| `DisposableEffect` / `SideEffect` → `LaunchedEffect` | runs later, not in the same apply pass |
| `collectAsStateWithLifecycle()` or `repeatOnLifecycle` ↔ `collectAsState()` | whether collection stops in the background |
| `LazyRow` ↔ `Row`; `contentPadding` → outer padding or offset | scroll range, clipping, focus search, state restore |
| Attaching `sharedElement` / `sharedBounds` later or conditionally | the return transition loses its source |
| Shortening a lazy `key` | item state is kept or lost differently |

## Versions

Check the resolved Compose version before suggesting an API; below the version, use the older form named in the rule or leave the code alone.

| API | From |
|------|------|
| `CompositingStrategy.ModulateAlpha` | UI 1.4 |
| `requireLayoutCoordinates()` | UI 1.7 |
| `onLayoutRectChanged`, `mutableStateSetOf`, `animateBounds` (experimental before 1.10) | 1.8 |
| `onVisibilityChanged` | UI 1.9 |
| `SideEffect(key)` | runtime 1.12 |
| `computedStateOf` | runtime 1.13 |
| Strong Skipping on by default | Kotlin 2.0.20 compiler |

## Measuring

- Numbers count only from a release build with R8 on (`kkandroid-r8`) and a Baseline Profile in place. If the project lacks one, say so once; don't add it to the work unless asked.
- Recomposition counts show that a read moved. Only a benchmark or trace shows that it got faster.
- No measurements: mark findings "static inference" and claim no speedup. That label doesn't replace step 3.

## 1. State, snapshots, stability

- **Defer high-frequency reads**: pass lambdas or `State`, read in layout or draw.
- **No backwards writes**: don't write state already read in this composition, nor write in layout/draw state read in composition. Causes first-frame jumps, jank, infinite recomposition. Writing then reading at the start of a composable is not a backwards write.
- **No redundant state wrapping**: `var p by remember { mutableStateOf(Path()) }; p = vm.getPath()` (immediately overwritten) only wastes a slot; use a plain `val` or read directly in `drawWithCache`.
- **Full `remember` keys**: every parameter/variable used in the block is a key. Use `remember` only for heavy allocation or object identity. When wrapping `derivedStateOf`, don't key on `state.value`.
- **`derivedStateOf`** only when the result changes less often than its inputs, or an expensive result is read many times. Compose 1.13+: `computedStateOf` for cheap conditions (e.g. `scrollState.value > 0`); it recalculates on every read. Simple expressions: a plain getter.
- **Sync derivation over async**: replace `produceState` + `snapshotFlow` observing Compose state with `derivedStateOf`.
- `toList()` a `SnapshotStateList` before repeated iteration. Don't read Compose state in property setters.

### Stability: skipping isn't free

- With Strong Skipping (default since Kotlin 2.0.20), unstable params (incl. plain `List`) skip when referentially equal (`===`).
- `@Stable`/`@Immutable` on a model, or `ImmutableList` instead of `List`, changes the check from `===` to `equals()`; for a new collection instance that compares element by element. Not a default fix: add or remove it only for a measured problem.
- `@Stable`/`@Immutable` matter only when the compiler can't infer stability (class from non-Compose module or an interface). Data classes with only `val` primitives and `String` are already inferred stable.

## 2. Layout and measurement

- Position: `onPlaced` relative to the parent, `onLayoutRectChanged` (throttled) for window bounds, `onSizeChanged` for size only, `onVisibilityChanged` for visibility. `onGloballyPositioned` also fires when an ancestor moves, so avoid it in anything that scrolls. In `Modifier.Node`, call `requireLayoutCoordinates()` on demand.
- Overlays (labels, tooltips) following a component: custom `Layout` measuring and placing both; coordinates stored in state and then used in `offset` arrive a frame late.
- Remove redundant wrapper `Box` and decorative `Canvas`; use modifiers or `drawBehind`.
- No `BoxWithConstraints`, `SubcomposeLayout` in hot paths and list items. Use intrinsic measurement sparingly, never deeply nested.

## 3. Lazy lists (LazyColumn, LazyRow, LazyGrid only)

- **Stable primitive `key`** when items can move, be inserted or removed.
- **`contentType` when a list mixes item layouts**: without it a header's slot may be reused for a card and rebuilt from scratch. Matters when items scroll off and are recycled; a list of a few items that all stay on screen gains nothing.
- No `list.indexOf(item)` in items; use `itemsIndexed`.
- Selection via `mutableStateOf(emptySet())`, `mutableStateSetOf()` or Map for O(1) lookup; pass `isSelected: () -> Boolean` to leaves.
- Collect shared Flows once outside the list, not per visible item.
- New fixed lists of 1–10 items that needn't scroll: `Column`/`Row` with a loop.
- Log impressions with `onVisibilityChanged` and its `minDurationMs`.
- Long, fast-scrolling lists only: attach `sharedBounds`/`sharedElement` once the item is visible, and test the way back.

## 4. Animation

- Alpha, scale, rotation inside `Modifier.graphicsLayer { }`; color in a draw lambda; position via `Modifier.offset { }`.
- Size via `Modifier.layout { }` animating constraints, or `animateBounds` in `LookaheadScope`; not `Modifier.size(animatedDp)`.
- Custom components and modifiers take `() -> Float`, not animated values.
- Animation in custom Modifiers: `Animatable` as a `Modifier.Node` member, launched in `onAttach()` with the node's `coroutineScope`.

## 5. Side effects, lifecycle, threading

- No side effects directly in composable bodies; use `SideEffect`, `LaunchedEffect` or event callbacks.
- New code, synchronous work on key change: `SideEffect(key)` (Compose 1.12+). Older versions: leave an existing keyed `DisposableEffect` alone.
- `remember` heavy allocations (date formatters, complex Paths) and sort/filter of large collections.
- Don't churn `LaunchedEffect` keys during animation/scroll; cancelling coroutines costs.
- Blocking I/O, parsing, DB in `withContext(Dispatchers.IO)`, optionally with `produceState`.
- Flows producing background work: `collectAsStateWithLifecycle()`; light in-memory StateFlow: `collectAsState()` is fine.
- Register system listeners and `BroadcastReceiver` once per screen with `DisposableEffect`.
- Long-running coroutines referencing params/callbacks: `rememberUpdatedState` to avoid stale values.
- `LaunchedEffect` + `delay()` instead of `Handler.postDelayed` and `TimerTask`.

## 6. Drawing

- Draw that re-runs per frame: build size-dependent `Path`, `Paint`, `Brush` in `drawWithCache`, read the changing value in `onDrawBehind`. Reading it in the cache block, or capturing a value that changes each recomposition, rebuilds the cache every time.
- Photos, network or bundled: the image loader the project already has, one shared instance, with a bounded size so it downsamples. Coil 2 (`io.coil-kt`) and 3 (`io.coil-kt.coil3`, network support is a separate artifact): `AsyncImage`; avoid `SubcomposeAsyncImage` in lists. Glide: `GlideImage` from its Compose artifact (still beta); avoid `GlideSubcomposition` in lists. Other loaders: their docs. No loader: ask before adding one.
- `painterResource` for vectors and small icons; it decodes bitmaps at full size on the main thread.
- Remember `RuntimeShader`, `ShaderBrush` in composition; update size-dependent uniforms in `drawWithCache`, per-frame ones in `onDrawBehind`.
- In hot loops `Path.rewind()`, not `reset()`; no `Pair`, `Triple`, `HashSet<Long>` (boxing), use `MutableLongSet` and `packInts`.

## 7. Custom Modifiers

Migrate old `Modifier.composed { }` to `ModifierNodeElement` + `Modifier.Node` (`DelegatingNode` when delegating to child nodes), implemented via capability interfaces like `DrawModifierNode`, `LayoutModifierNode`, `SemanticsModifierNode`, `CompositionLocalConsumerModifierNode`; avoids running a composition for every element that uses the modifier and allows node reuse.

## Report format

Hottest first. Each item: `file:line` — trigger and frequency — phase now → phase after — fix (key code) — why behavior stays the same — evidence: measured, read in source, or inference.

Then one short list of hot paths checked and already fine. List rejected ideas only if the user is likely to ask about them.

## Writing a plan

Use `kkplan` for the format; on top of that:

- One task per proven finding, hottest first. No tasks for cold or no-op items, not even marked optional.
- Compare the task's code with the current code before keeping it: if only the syntax differs, delete the task.
- Acceptance per task: the number that must drop (e.g. "`CastAvatar` recompositions per focus move: every frame → 1–2") plus the on-device check that it looks and behaves the same.
- Check project facts instead of assuming: library versions and transitive dependencies (`./gradlew :app:dependencies`, not only the version catalog), commit types in `AGENTS.md` and `git log` (`perf:` may not be allowed).

After changes use `kkverify`.

## Source

Distilled from [android/skills](https://github.com/android/skills) `jetpack-compose/jetpack-compose-performance` and its references (Google LLC, Apache-2.0), rewritten. Steps 1–4 are KnifelfSkill's own. Where this differs from the original (`contentType`, `onPlaced`, empty `DisposableEffect`), it follows the Compose 1.10.6 sources; don't restore the original wording.
