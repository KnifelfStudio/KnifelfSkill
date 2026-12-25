---
name: kkios
description: "iOS help: SwiftUI, accessibility, adaptive layout, Swift concurrency. Use for any iOS, Swift, SwiftUI or Xcode work; routes to the right specialist skill."
---

# iOS pack entry

Workflow still follows the general skills (kkclarify, kkplan, kktdd, kkdebug, kkverify, kkreview). This covers only iOS specifics and when to switch to a specialist skill. Existing project conventions win.

## Specialist skills

| Situation | Load |
|------|------|
| Writing/reviewing SwiftUI: state and data flow, ForEach, navigation, deprecated APIs, performance | `kkios-swiftui` |
| Accessibility, design rules, iPad multitasking and foldables, safe areas, toolbars, localization | `kkios-design` |
| Concurrency compiler errors, data races, async/await rewrites, Swift 6 migration | `kkios-concurrency` |

## Check first

Deployment target (iOS version), Xcode and Swift version, SwiftUI or UIKit, dependency manager (SPM, CocoaPods), concurrency model (async/await, Combine, callbacks), whether Swift 6 strict concurrency is on. New code follows existing choices. The specialist skills mark which iOS, Swift or Xcode an API needs; an API without a mark: check its availability in Apple's docs before using it.

## Locating code

Use `kklocate`'s kkgraph. Common iOS entry points:

- **UI text**: `explore "<the text>"` finds the key in `Localizable.strings` or String Catalog, then `explore "<key>"` finds the view.
- **Screens**: SwiftUI `XxxView`, `navigationDestination`; UIKit `UIViewController` subclasses; storyboard/xib identifiers via literal `explore "<identifier>"`.
- **Extensions**: one type is often split across many `extension`s; `find <TypeName>` lists them all.

## Seven-step ladder, iOS

- Use system frameworks first: `Codable`, `URLSession` async API, `Observation` (`@Observable`, iOS 17+), `UserDefaults`, `FileManager`, `Foundation` formatters (`formatted()`).
- No new library if an existing one does it; no unrequested generic networking wrapper.
- No protocol with a single implementation unless tests must substitute it (then extract only the methods tests need).

## TDD and lean tests

- Business logic in types independent of UIKit/SwiftUI; test with XCTest or Swift Testing (`@Test`).
- Swift Testing: table-driven via `@Test(arguments:)`; XCTest: loop over an array, include the input in failure messages.
- Async code: write `async` test functions, never `sleep`; inject a clock to control time.
- UI tests (XCUITest) only for a few key flows; find elements by accessibility identifier.
- Network: intercept with `URLProtocol` or inject a protocol-based client; no real requests.

## Debugging

- Crashes: read the full crash log and stack, symbolicate, inspect the crashing thread; `EXC_BAD_ACCESS`: reproduce with Address Sanitizer and Zombies.
- Data races: Thread Sanitizer; main-thread hangs: Instruments Time Profiler or Hang detection.
- Memory: Memory Graph Debugger for retain cycles; confirm with Instruments Leaks and Allocations.
- Release-only bugs: check optimization level, conditional compilation, uninitialized values or force unwraps.

## Verify commands

Run what fits the project; exit code decides:

```bash
swift test                                   # Swift Package
xcrun simctl list devices available            # pick a simulator this Xcode has
xcodebuild test -scheme <Scheme> -destination 'platform=iOS Simulator,name=<device>'
xcodebuild build -scheme <Scheme> -destination 'generic/platform=iOS'
swiftlint                                    # if configured
```

## Extra review checks

If the UI pack is installed, visual style and AI look (palette, gradients, emoji icons, type hierarchy, template layouts) go to `kkui-review`; this pack checks platform implementation only.

1. **Memory**: strong `self` in closures causing cycles; delegates not `weak`; `Timer`, notifications, KVO not released.
2. **Main thread**: UI updates off main; missing `@MainActor`; sync I/O or heavy compute on main.
3. **Concurrency**: `Task` without cancellation handling; actor reentrancy causing inconsistent state; `Sendable` warnings silenced with `@unchecked` instead of fixed.
4. **Force unwraps and `try!`** where input comes from network, user or files.
5. **Lifecycle**: state restoration after backgrounding/termination; `@State` vs `@StateObject` misuse rebuilding state.
6. **Compatibility**: APIs above deployment target without `if #available`.

## Security floor (iOS)

- Tokens/passwords in Keychain, not `UserDefaults` or plain files; no secrets in code or Info.plist.
- Don't disable ATS, allow arbitrary HTTP, or skip certificate validation.
- Validate parameters from URL Schemes and Universal Links.
- Never log personal data or tokens; use `Logger` `privacy` annotations.
- Request only needed permissions, with clear Info.plist usage strings; handle denial.

## Sources

Specialist skills distilled from [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill) (Paul Hudson, MIT), [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill) and [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) (Antoine van der Lee, MIT); each skill cites its source at the end. For SwiftData, Swift Testing and more, install skills listed in [twostraws/Swift-Agent-Skills](https://github.com/twostraws/Swift-Agent-Skills).
