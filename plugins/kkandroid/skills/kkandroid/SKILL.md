---
name: kkandroid
description: "Android help: testing, Compose jank, ANR, app size, security, upgrades. Use for any Android, Kotlin, Jetpack Compose or Gradle work; routes to the right specialist skill."
---

# Android pack entry

Workflow stays generic (kkclarify, kkplan, kktdd, kkdebug, kkverify, kkreview). This covers only how it applies on Android and when to switch to a specialist skill. Existing project conventions win.

## Specialist skills

| Situation | Load |
|------|------|
| Set up or review test strategy, unsure which test type | `kkandroid-testing` |
| Jank, dropped frames, excess recomposition, optimizing Compose | `kkandroid-compose-perf` |
| ANR, main-thread blocking, ANR trace analysis | `kkandroid-anr` |
| App size, keep rules, release-only bugs | `kkandroid-r8` |
| Exported components, Intents, permissions, ContentProvider, JNI | `kkandroid-security` |
| Edge-to-edge, large screens, AGP 9 upgrade, XML to Compose, Navigation 3 | `kkandroid-modernize` |

## Generic workflow on Android

- **Before coding**: check module layout in `settings.gradle(.kts)`, `libs.versions.toml`, minSdk/targetSdk, Compose vs View, DI approach, async approach (coroutines, Flow, RxJava), and the libraries for images, JSON and network with their versions. New code follows existing choices; fixes in the specialist skills differ per library and version.
- **Seven-step ladder**: first what Jetpack/platform provide (`ViewModel`, `SavedStateHandle`, `DataStore`, `WorkManager`, `Room`, Activity Result API, Photo Picker), then installed libs. No base class for one screen; no interface for a single-implementation repository unless tests must swap it.
- **TDD**: business logic in framework-free classes, JVM unit tests (`src/test`); coroutines with `runTest` plus `Dispatchers.setMain`; table-driven via `listOf(input to expected).forEach`. Layering and frameworks: `kkandroid-testing`.
- **Debug**: read full `adb logcat` and `Caused by` first; suspect R8 first only when it reproduces in release only; ANR → `kkandroid-anr`.
- **Verify** (run tasks the project actually has; exit code decides):

  ```bash
  ./gradlew testDebugUnitTest
  ./gradlew lintDebug
  ./gradlew assembleDebug
  ./gradlew connectedDebugAndroidTest   # when a device exists and the change touches instrumented tests
  ```

- **Extra review checks**: lifecycle leaks (long-lived objects holding Activity/View, binding used after `onDestroyView`), main-thread I/O, `GlobalScope` and coroutines not lifecycle-bound, UI collecting Flow without `repeatOnLifecycle`, state lost on process death, API above minSdk without version check, targetSdk upgrade behavior changes (notification permission, foreground service types, exact alarms, scoped storage). Components, Intents, permissions, JNI → `kkandroid-security`; other security → the floor below. With the UI pack installed, visual style and AI look (template palettes, gradients, emoji icons, hardcoded colors/sizes) → `kkui-review`.

## Security floor (Android)

- Tokens and passwords never in plain `SharedPreferences`, files or external storage: encrypt with an AndroidKeyStore key. `EncryptedSharedPreferences` is deprecated; don't add it to new code. No secrets in code, resources or `BuildConfig`.
- No cleartext traffic to production hosts (`usesCleartextTraffic`, `cleartextTrafficPermitted`; on by default up to API 27). Never a trust-all `TrustManager` or `HostnameVerifier`; debug CAs go in `<debug-overrides>`.
- WebView: load only allowlisted hosts; JavaScript and file access off unless needed; `addJavascriptInterface` only for content you control; never `proceed()` in `onReceivedSslError`.
- Never log tokens or personal data; keep secrets out of backups (`allowBackup`, backup rules).
- Validate every deep link and Intent parameter.

## Locating code

Use `kklocate`'s kkgraph; it also indexes XML resources. Common Android entry points:

- **UI text**: `explore "the text"` finds its name in `strings.xml`, then `explore that_name` finds uses of `R.string.x`, `stringResource(...)`.
- **Views**: `explore view_id` finds both `@+id/x` in layouts and `R.id.x` in code; ViewBinding fields are camelCase (`btn_ok` → `binding.btnOk`), search with `find btn ok`.
- **Screens**: Manifest Activities, nav routes (NavKey, route strings), `@Composable` screen functions like `XxxScreen`, then follow `XxxViewModel` to the data layer.
- **Modules**: `include` and `project(":core:data")` in `settings.gradle(.kts)`; confirm which module holds the code first.
- **DI**: `explore InterfaceName`; then follow the project's DI: Hilt or Dagger `@Binds`, `@Provides`; Koin `single`, `factory`, `viewModel` in its modules; hand-written containers.

## Not covered

Wear OS, Android TV, Android XR, Automotive, CameraX, Media3 casting, widgets (Glance), credentials/identity, on-device AI (ML Kit GenAI, LiteRT), Play Billing upgrades, Play policy checks, Perfetto profiling are not distilled in KnifelfSkill. When they come up, suggest Google's official Android skills ([android/skills](https://github.com/android/skills)), usable alongside KnifelfSkill. Claude Code install:

```
/plugin marketplace add android/skills
/plugin install android-skills@android-skills
```

## Source

Specialist skills distilled from [android/skills](https://github.com/android/skills) (Google LLC, Apache-2.0); each skill names its exact source at the end.
