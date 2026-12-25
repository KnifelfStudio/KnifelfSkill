---
name: kkios-concurrency
description: "Swift concurrency: data races, isolation errors, async/await, actors, Sendable, Swift 6 migration. Use for concurrency compiler errors or thread-safety issues."
---

# Swift concurrency

## 1. Check project settings first (every time)

In `Package.swift` or `.pbxproj`:

| Setting | SwiftPM | Xcode |
|------|---------|-------|
| Language mode | `swiftLanguageModes` | Swift Language Version |
| Strict concurrency | `StrictConcurrency` experimental feature | `SWIFT_STRICT_CONCURRENCY` |
| Default isolation (Swift 6.2+) | `.defaultIsolation(MainActor.self)` | `SWIFT_DEFAULT_ACTOR_ISOLATION` |
| Upcoming features | `.enableUpcomingFeature(...)` | `SWIFT_UPCOMING_FEATURE_*` |

New app projects made in Xcode 26+ default to MainActor isolation; packages and older projects default to nonisolated. Still **don't guess** from the Xcode version: read the setting, ask if unsure. Record the exact diagnostic and symbol, identify the isolation boundary (`@MainActor`, custom actor, actor instance, `nonisolated`), and whether the code is really UI-related.

## 2. Floor

- **`@MainActor` is not a universal fix**; justify why the code belongs to UI.
- Prefer structured concurrency; `Task.detached` needs a clear reason.
- `@preconcurrency`, `@unchecked Sendable`, `nonisolated(unsafe)`: document why it's safe and how to remove it later.
- Smallest safe change; no unrelated refactors during migration.

## 3. Common diagnostics, minimal fixes

| Diagnostic | Ask first | Minimal fix |
|------|------|---------|
| Main actor-isolated member used from nonisolated context | Really UI? | Isolate caller to `@MainActor`; `await MainActor.run` only if main-thread ownership is correct |
| Actor-isolated type doesn't conform to protocol | Must the requirement run on the actor? | Swift 6.2+: isolated conformance (`extension Foo: @MainActor P`); before: `nonisolated` requirement with only Sendable data, or `@preconcurrency` conformance with a reason; `nonisolated` only for truly isolation-agnostic requirements |
| Sending non-Sendable value risks data race | Which boundary is crossed? | Keep access within one actor, or make the value an immutable value type |
| `async_without_await` (SwiftLint) | Does a protocol, override or `@concurrent` require async? | Remove `async` or disable locally with a reason; **never add fake awaits** |
| `wait(...)` unavailable in async context | Legacy XCTest wait? | Use `await fulfillment(of:)` or Swift Testing |
| Core Data concurrency warning | `NSManagedObject` crossing queues? | Pass its `NSManagedObjectID` |

Quick fixes only when the issue is confined to one file/type, the boundary is clear, and 1–2 steps preserve behavior. Unclear settings, cross-module, public API changes or unsafe escape hatches: full process.

## 4. Pick the right tool

| Need | Use |
|------|----|
| Single async op | `async/await` |
| Fixed number of parallel ops | `async let` (auto-cancels on throw) |
| Dynamic number of parallel ops | `withTaskGroup` |
| Sync → async | `Task { }` (inherits current actor) |
| Shared mutable state | `actor` (over locks/queues; keep isolated region small) |
| UI state | `@MainActor` |

- `Task { }` inherits the isolation of where it is created. **Choose by its synchronous prefix** (from `{` to first `await`): the prefix needs the main actor (e.g. `self.isLoading = true`) → keep the inherited isolation; otherwise start it off the actor and hop to main only for UI updates.
- Leaving the caller's isolation depends on the compiler and settings:

  | Project | `nonisolated async` function runs | To leave the caller's actor |
  |------|------|------|
  | Swift 6.2+ with `NonisolatedNonsendingByDefault` (part of Approachable Concurrency) | on the caller's actor | mark it `@concurrent`; `Task { @concurrent in }` |
  | Without that feature (incl. Swift 6.2+ default) | off the actor, on the global executor | plain `nonisolated async` is enough; `@concurrent` states it explicitly in 6.2+ |

## 5. Required checks

1. Verify build settings before interpreting diagnostics.
2. One error category at a time (e.g. clear all Sendable issues first); build clean before moving on; don't mix unrelated fixes in one commit.
3. Run tests, especially actor, lifecycle and cancellation tests; prefer Swift Testing for new tests.
4. Verify performance claims with Instruments; don't guess.
5. Long-running tasks must be releasable and cancellable; check `Task.isCancelled` in long loops.
6. No semaphores or ad-hoc locks in async contexts; express ownership with an actor, or `Mutex` (iOS 18+; `OSAllocatedUnfairLock` from iOS 16) for short synchronous sections never held across `await`.
7. **Never block main thread waiting on async work**: `DispatchSemaphore.wait()` on main for a `Task { }` created there deadlocks, because the task inherits the main actor.
8. **Every continuation resumes exactly once on every callback path**: twice crashes, never hangs the caller forever.
9. When converting closures to async, watch lifetime issues from strong `self` in tasks.

## Swift 6 migration loop

Build → fix one category → rebuild clean → run tests → next file/module. Fix any new warnings a fix introduces first; no batch mixed changes.

## Sources

Distilled from [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) (Antoine van der Lee, MIT). Isolation rules checked against Swift Evolution SE-0338, SE-0461, SE-0466 and SE-0470.
