---
name: kkandroid-testing
description: "Set up or review Android testing: unit, Compose UI, screenshot, database, navigation and end-to-end tests. Use when choosing between Robolectric, Espresso, Roborazzi, Paparazzi and the like."
---

# Android test setup

Use with `kktdd`: pick the test layer first, then write red-green. Lean tests: the layering below puts each test in the cheapest layer that still catches the bug.

## 1. Survey current state (read-only, short report)

In `libs.versions.toml` and module build files, confirm:

1. DI: Hilt, Koin, Anvil, or hand-written Dagger.
2. Local unit test framework: JUnit4 or JUnit5.
3. Mocking: Mockito, MockK, or none.
4. Robolectric use: only as platform fakes; running Espresso/Compose UI tests on JVM; or with Roborazzi for screenshots.
5. UI: pure Compose, pure View, or mixed.
6. UI behavior tests: Compose testing (`androidx.compose.ui:ui-test-*`) or Espresso (watch for wrappers like Kaspresso).
7. Screenshot test type: device (Dropshots), Robolectric (Roborazzi), LayoutLib (Paparazzi or Compose Preview Screenshot Testing).
8. End-to-end tests present (UIAutomator, Appium)?

**Always keep frameworks the project already chose**; don't switch.

## 2. Defaults when no test framework exists

Only when the project has nothing and the user specified nothing. These are the choices of Google's testing skill, not requirements:

- JUnit4 for local and instrumented tests; JaCoCo coverage (add `jacoco` plugin only to modules with tests).
- UI behavior: Espresso for Views, Compose testing API for pure Compose; both run on JVM via Robolectric.
- Screenshots: Compose Preview Screenshot Testing. It is experimental and its setup depends on AGP. AGP 9.5+: the test suite form `testOptions { screenshotTests.create(...) }`, with `android.experimental.enableScreenshotTest=true` and `android.experimental.testSuiteSupport=true` in `gradle.properties`. Lower: the standalone `com.android.compose.screenshot` plugin, no longer maintained; tell the user. Read the official page for the AGP in use before writing the block. Don't upgrade AGP just for screenshot tests; don't mix both forms in one module.
- Device screenshots: Dropshots; end-to-end: UI Automator.
- Add mocking only when truly needed; choose MockK.

No DI framework: non-multiplatform projects install Hilt; multiplatform projects ask the user Koin or kotlin-inject. Instrumented tests need a custom `testInstrumentationRunner` and the framework's required rules (Hilt: `@HiltAndroidTest` + `HiltAndroidRule`, compiler dep via `kspAndroidTest`, or `kaptAndroidTest` where the project still uses kapt; Koin: its own test module and rules).

## 3. Testability: fakes first, mocks last

- Depends on Android framework classes or external libs: prefer fakes. If none, extract an interface, rename the original to a `Default` implementation, put the fake in the `test` or `androidTest` source set.
- Mock only when no interface can be extracted (no source access).
- UI tests swap slow/flaky deps at runtime via DI to simulate: wrong password, offline, server down, bad JSON, insufficient permission, disk full, no front camera; replace real storage/network with in-memory DB and repositories for fast, stable tests.

## 4. What each layer tests

| Layer | Tests | Location | Doesn't test |
|----|-------|------|---------|
| Unit | All business logic files: ViewModel, Repository, DAO, etc. | `test` | Activity, Compose layouts, DI config |
| UI behavior | UI correct for given state; state changes correct after user actions | `test` (Robolectric) | Pixels and styling |
| Database | Room/SQLDelight on real SQLite, in-memory DB | `androidTest` | |
| Screenshot | Layout and style across sizes, themes, font scales | Per chosen framework | Interaction |
| Navigation | Back, deep links, "exit from home" with multiple back stacks, etc. | `test` | |
| End-to-end | Few critical user journeys (Google's skill aims at ~5% of all tests) | `androidTest` | Anything testable lower |

## 5. Writing notes

- **Compose behavior tests**: `ComposeTestRule` with `ComponentActivity` (gives string resources). Find nodes with semantic matchers first; use `testTag` only when a node needs 3+ combined matchers. Test state restoration once per screen.
- **View behavior tests**: Espresso matchers and actions.
- **Screenshot tests cover only two kinds** (sizes are the Google skill's defaults; use the project's own if it has them):
  - Screen-level: widths 400, 610, 900dp × heights 400, 500, 1000dp = 9 sizes; plus at 400×500 one shot each for alternate theme and 1.5× font scale.
  - Component-level: one per component per theme and font scale.
  - Screens with very different states (e.g. loading) get one shot via injected state; screenshots don't test behavior.
- **Simulate window size and font scale**: Compose `DeviceConfigurationOverride` (Compose UI 1.7+); older versions: Robolectric qualifiers or an emulator.
- **Device screenshots** only for verifying system UI interaction (edge-to-edge drawing, notifications, picture-in-picture).

## 6. Wrap-up

Ask whether to document the test strategy. If yes: update `AGENTS.md` if it exists; otherwise write `docs/testing.md` (how to run each test type, where screenshot baselines live) and create `AGENTS.md` linking to it.

## Source

Distilled from [android/skills](https://github.com/android/skills) `testing/testing-setup` (Google LLC, Apache-2.0), rewritten and organized per KnifelfSkill's lean-tests principle.
