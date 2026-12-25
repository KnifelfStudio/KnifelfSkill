---
name: kkandroid-modernize
description: "Android migrations: edge-to-edge, adaptive large screens, AGP 9, XML to Compose, Navigation 3. Use when doing any of these upgrades."
---

# Android modernization and migration

Split migrations into small steps per `kkplan`; each step compiles and passes tests. Before UI changes, capture a baseline with screenshot tests or screenshots (see `kkandroid-testing`).

## 1. Edge-to-edge

Enforced on Android 15+ once targetSdk is 35.

1. Every Activity calls `enableEdgeToEdge()` before `setContent`.
2. Activities using the soft keyboard set `android:windowSoftInputMode="adjustResize"` in the manifest.
3. Handle system bar insets with **one method only, no double padding**:
   - Prefer `Scaffold`, passing `innerPadding` to content.
   - Material 3 TopAppBar, BottomAppBar, NavigationBar, NavigationRail, Drawers and ModalBottomSheet handle safe areas themselves. Material 2 app bars take insets via the `windowInsets` parameter; don't pad the parent, or the background won't draw under system bars.
   - Outside Scaffold: `Modifier.safeDrawingPadding()` or `windowInsetsPadding(WindowInsets.safeDrawing)`.
4. **Lists**: pass insets to `LazyColumn` `contentPadding` with `consumeWindowInsets`; no `Modifier.padding()` on the list's parent (clips content, can't scroll behind system bars).
5. **Text fields**: every `TextField` parent has `imePadding()`, `safeDrawingPadding()` or similar, or Scaffold `contentWindowInsets` = `safeDrawing`/`ime`, so the keyboard never covers it. One of them, not both: `imePadding()` on top of insets that already include the IME pads twice.
6. FAB above the nav bar (inside Scaffold or with `safeDrawingPadding()`); a full-screen Dialog (`usePlatformDefaultWidth = false` plus `fillMaxSize()`) also sets `decorFitsSystemWindows = false` in `DialogProperties`.
7. If status bar icons are unreadable, draw a translucent status bar scrim over content.

Verify: `./gradlew build` passes; check first/last list items, text fields and FAB under both 3-button and gesture navigation.

## 2. Adaptive large screens and foldables

In order: assess current state → remove letterboxing (don't lock orientation or aspect ratio; with targetSdk 36 Android 16+ ignores those limits on displays ≥ 600dp wide, and from 37 there is no opt-out) → switch nav between bottom bar and rail by window width → multi-pane layouts (list-detail, supporting pane) via Navigation 3 Scenes or Material 3 Adaptive → add columns to vertical lists by width (lazy list → lazy grid, non-lazy → Grid) → hide app bar on scroll → preserve state across config changes (`rememberSaveable`, list scroll position, Navigation 3 back stack and multiple back stacks, player state) → keyboard shortcuts, mouse pointer, hover tooltips as needed → foldable tabletop mode. Finally build and run screenshot tests; **never update screenshot baselines yourself**, have the user confirm first.

## 3. Upgrade to AGP 9

1. If AGP < 9, first ask the user to upgrade to latest stable with Android Studio's AGP Upgrade Assistant and confirm (only if they explicitly ask to skip, upgrade yourself per the migration guide). Mind each AGP version's minimum Gradle, JDK, Kotlin. KMP projects unsupported.
2. Update the tools that hook into AGP. Which ones matter depends on what the project uses; read each one's release notes for its AGP 9 line:
   - AGP 9.0 needs Gradle 9.1, JDK 17 and Kotlin 2.2.10; later 9.x need newer Gradle (9.5: Gradle 9.6). Check the release notes of the exact version.
   - Hilt: the Gradle plugin 2.59+ **requires** AGP 9, so raise it in the same step as AGP, not before.
   - KSP: AGP 9.0 needs at least 2.2.10-2.0.2. For later AGP or Kotlin, check the release notes of all three.
   - Paparazzi: 2.0.0-alpha05.1 or later. alpha05 is for AGP 8, alpha04 and lower break on Gradle 9.
3. Migrate to AGP built-in Kotlin support.
4. Migrate to the new AGP DSL.
5. kapt doesn't work with built-in Kotlin: move to KSP where each processor supports it, otherwise use the `com.android.legacy-kapt` plugin.
6. Handle custom `BuildConfig` fields.
7. Remove transitional flags from `gradle.properties`: `android.builtInKotlin`, `android.newDsl`, `android.uniquePackageNames`, `android.enableAppCompileTimeRClass`; don't add `android.disallowKotlinSourceSets=false`.

Verify: IDE sync, `./gradlew help`, `./gradlew build --dry-run` all succeed. Don't run `clean` (wastes time). Opt-out flags (`android.newDsl=false` etc.) are a stopgap: AGP 10 removes them.

## 4. XML to Compose (one layout at a time)

1. Pick candidate: if user didn't specify, a layout with few deps, high reuse, low risk.
2. Analyze hierarchy, custom Views, data binding, themes and styles.
3. Write migration plan; get user confirmation.
4. Baseline: screenshot from user, or a screenshot test of the XML version.
5. Confirm Compose deps and compiler are configured.
6. Migrate only the minimal theme this layout needs; keep the XML theme for interop; follow existing naming and values.
7. Write the Compose version; must include a `@Preview`.
8. Replace usages with `ComposeView` (Compose in View) or `AndroidView` (View in Compose).
9. Compare baseline and preview on layout/style only until they match; then write a Compose UI test.
10. Delete migrated XML and its old tests, only code/resources not referenced elsewhere.

## 5. Navigation 3

- From Navigation 2: first move to type-safe destinations, then switch to Navigation 3 per the official migration guide.
- App owns the back stack (saveable back stack); map route keys to UI with the entry provider DSL.
- Official samples exist for: bottom nav with multiple back stacks, deep links (static URI, with args, synthetic back stack), Dialog and BottomSheet destinations, list-detail and two-pane Scenes, transitions. For these, install the official skill for sample code (see `kkandroid`).

## Source

Distilled from [android/skills](https://github.com/android/skills) `system/edge-to-edge`, `jetpack-compose/adaptive`, `build-system/agp/agp-9-upgrade`, `jetpack-compose/migration/migrate-xml-views-to-jetpack-compose`, `navigation/navigation-3` (Google LLC, Apache-2.0), rewritten.
