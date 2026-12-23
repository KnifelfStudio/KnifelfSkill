---
name: ks-android-compose-perf
description: "Diagnose and fix Jetpack Compose performance: stability, recomposition, lazy lists, layout, animation. Use for jank, dropped frames or too many recompositions."
---

# Compose performance

Confirm prerequisites, then sweep all seven categories: go through every `@Composable`, every modifier chain, every lazy list's data model; don't stop at the first issue. After changes use `ks-verify`: perf conclusions rest on benchmarks or traces, not recomposition counts.

## 0. Prerequisites (fix these first if unmet)

1. **Measure release builds only**: ART verification in debuggable builds slows execution heavily; numbers are meaningless.
2. **R8 on**: it optimizes bytecode and coroutine dispatch (see `ks-android-r8`).
3. **Baseline Profile present**: covering cold start and main scrolling screens.

## 1. State, snapshots, stability

- **Defer high-frequency state reads to later phases**: lambda modifiers (`Modifier.offset { }`, `Modifier.graphicsLayer { }`) read in layout/draw, not composition.
- **No backwards writes**: don't write state already read in this composition, nor write in layout/draw state read in composition. Causes first-frame jumps, jank, infinite recomposition. Writing then reading at the start of a composable is not a backwards write.
- **No redundant state wrapping**: `var p by remember { mutableStateOf(Path()) }; p = vm.getPath()` (immediately overwritten) only wastes a slot; use a plain `val` or read directly in `drawWithCache`.
- **Full `remember` keys**: every parameter/variable used in the block is a key. `remember` has cost (key count plus one slot, key comparison each recomposition); use only for heavy allocation or object identity. When wrapping `derivedStateOf`, don't key on `state.value`.
- **`computedStateOf` vs `derivedStateOf`**: Compose 1.13+, simple conditions (e.g. `scrollState.value > 0`) use `computedStateOf` (faster invalidation); older versions `remember { derivedStateOf { } }`. Reserve `derivedStateOf` for expensive computations read many times.
- **Simple expressions: plain getter**, no `derivedStateOf`.
- **Sync derivation over async**: replace `produceState` + `snapshotFlow` observing Compose state with sync `derivedStateOf` (or `computedStateOf`).
- **Store repeated reads in locals**; `toList()` a `SnapshotStateList` before repeated iteration.
- **Don't read Compose state in property setters**.

### Stability: skipping isn't free

- With Strong Skipping, even unstable params (incl. plain `List`) skip when referentially equal (`===`).
- **Don't add `@Stable`/`@Immutable` to models containing collections (`List`, `Set`, `Map`), and don't swap `List` for `ImmutableList`**: turns O(1) reference comparison into O(N) `equals()`, costlier than recomposing.
- Existing `@Stable`/`@Immutable`: suggest removal only if both "data source of a lazy list" and "large or deeply nested"; otherwise leave and don't report.
- Add `@Stable`/`@Immutable` only when the compiler can't infer stability (class from non-Compose module or an interface), the source creates new objects every time (e.g. Room, MVI), and the class is small, flat, collection-free. Data classes with only `val` primitives and `String` are already inferred stable; don't annotate.
- Rather than force skipping, make composables cheap: defer state reads and verify with benchmarks.

## 2. Layout and measurement

- No `onGloballyPositioned`: visibility via `Modifier.onVisibilityChanged`, local position via `onPlaced` or `onLayoutRectChanged`, in `Modifier.Node` call `requireLayoutCoordinates()` on demand.
- Overlays (labels, tooltips) following a component: custom `Layout` measuring and placing both; don't store coordinates in state then `offset` (one frame late plus an extra composition).
- Dynamic offset: `Modifier.offset { IntOffset(...) }`.
- Remove redundant wrapper `Box` and decorative `Canvas`; use modifiers or `drawBehind`.
- No `BoxWithConstraints`, `SubcomposeLayout` in hot paths and list items.
- Use intrinsic measurement sparingly, never deeply nested.

## 3. Lazy lists (LazyColumn, LazyRow, LazyGrid only)

- **Every item gets a primitive `key` and `contentType`**; missing `contentType` prevents slot reuse while scrolling.
- No `list.indexOf(item)` in items; use `itemsIndexed`.
- Selection via `mutableStateOf(emptySet())`, `mutableStateSetOf()` or Map for O(1) lookup; pass `isSelected: () -> Boolean` to leaves.
- Read CompositionLocals like `LocalContext.current` once in the parent and pass down, not per item.
- Collect shared Flows once outside the list, not `collectAsStateWithLifecycle()` per visible item.
- Fixed small lists of 1–10: `Column`/`Row` with a loop, skipping lazy overhead.
- Don't log impressions with `LaunchedEffect(Unit)` in items (prefetched items misfire); use `onVisibilityChanged` plus dwell time.
- Shared element transitions in items: attach `sharedBounds`/`sharedElement` after the item is visible.

## 4. Animation

- Read alpha, scale, rotation, color inside `Modifier.graphicsLayer { }` (draw phase directly).
- Offset via `Modifier.offset { }`; size animation via `Modifier.layout { }` animating constraints, or `animateBounds` in `LookaheadScope`; not `Modifier.size(animatedDp)`.
- Custom components take lambdas like `() -> Float`, not animated values.
- Animation in custom Modifiers: `Animatable` as a `Modifier.Node` member, launched in `onAttach()` with the node's `coroutineScope`.

## 5. Side effects, lifecycle, threading

- No side effects directly in composable bodies; use `SideEffect`, `LaunchedEffect` or event callbacks.
- No `LaunchedEffect` for sync operations, no `DisposableEffect` with empty `onDispose {}` as filler; use `SideEffect` (keys supported from 1.12; older: a remembered holder tracks keys).
- Cache heavy allocations (date formatters, complex Paths) and sort/filter computations with `remember`.
- Merge multiple `LaunchedEffect(Unit)` into one with inner `launch`.
- Don't churn `LaunchedEffect` keys during animation/scroll; cancelling coroutines costs.
- Blocking I/O, parsing, DB in `withContext(Dispatchers.IO)`, optionally with `produceState`.
- Flows producing background work: `collectAsStateWithLifecycle()`; light in-memory StateFlow: `collectAsState()` is fine.
- Register system listeners and `BroadcastReceiver` once per screen with `DisposableEffect`.
- Null-check possibly-null callbacks before launching effects.
- Long-running coroutines referencing params/callbacks: `rememberUpdatedState` to avoid stale values.
- `LaunchedEffect` + `delay()` instead of `Handler.postDelayed` and `TimerTask`.

## 6. Drawing

- Cache `Path`, `Paint`, `Brush` with `Modifier.drawWithCache`.
- Network images: Coil `AsyncImage`; local: `painterResource`; don't self-load into `Image`.
- Remember `RuntimeShader`, `ShaderBrush` in composition; update size-dependent uniforms in `drawWithCache`, per-frame ones in `onDrawBehind`.
- In hot loops `Path.rewind()`, not `reset()`.
- Avoid boxing collections like `Pair`, `Triple`, `HashSet<Long>`; use `MutableLongSet` and `packInts`.

## 7. Custom Modifiers

Migrate old `Modifier.composed { }` to `ModifierNodeElement` + `Modifier.Node` (`DelegatingNode` when delegating to child nodes), implemented via capability interfaces like `DrawModifierNode`, `LayoutModifierNode`, `SemanticsModifierNode`, `CompositionLocalConsumerModifierNode`; removes per-node subcomposition cost and allows node reuse.

## Report format

Each item: `file:line` — category — why slow (which phase triggered, how often) — fix (key code after change). Without benchmark data, say it's static inference.

## Source

Distilled from [android/skills](https://github.com/android/skills) `jetpack-compose/jetpack-compose-performance` and its references (Google LLC, Apache-2.0), rewritten.
