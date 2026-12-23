---
name: ks-ios-concurrency
description: "Swift concurrency: data races, isolation errors, async/await, actors, Sendable, Swift 6 migration. Use for concurrency compiler errors or thread-safety issues."
---

# Swift concurrency

## 1. Check project settings first (every time)

In `Package.swift` or `.pbxproj`:

| Setting | SwiftPM | Xcode |
|------|---------|-------|
| Language mode | `swiftLanguageModes` | Swift Language Version |
| Strict concurrency | `StrictConcurrency` experimental feature | `SWIFT_STRICT_CONCURRENCY` |
| Default isolation | `.defaultIsolation(MainActor.self)` | `SWIFT_DEFAULT_ACTOR_ISOLATION` |
| Upcoming features | `.enableUpcomingFeature(...)` | `SWIFT_UPCOMING_FEATURE_*` |

New Xcode 26 projects often default to MainActor isolation with Approachable Concurrency, but **don't guess**; ask if unsure. Record the exact diagnostic and symbol, identify the isolation boundary (`@MainActor`, custom actor, actor instance, `nonisolated`), and whether the code is really UI-related.

## 2. Floor

- **`@MainActor` is not a universal fix**; justify why the code belongs to UI.
- Prefer structured concurrency; `Task.detached` needs a clear reason.
- `@preconcurrency`, `@unchecked Sendable`, `nonisolated(unsafe)`: document why it's safe and how to remove it later.
- Smallest safe change; no unrelated refactors during migration.

## 3. Common diagnostics, minimal fixes

| Diagnostic | Ask first | Minimal fix |
|------|------|---------|
| Main actor-isolated member used from nonisolated context | Really UI? | Isolate caller to `@MainActor`; `await MainActor.run` only if main-thread ownership is correct |
| Actor-isolated type doesn't conform to protocol | Must the requirement run on the actor? | Isolated conformance (`extension Foo: @MainActor P`); `nonisolated` only for truly isolation-agnostic requirements |
| Sending non-Sendable value risks data race | Which boundary is crossed? | Keep access within one actor, or make the value an immutable value type |
| `async_without_await` (SwiftLint) | Does a protocol, override or `@concurrent` require async? | Remove `async` or disable locally with a reason; **never add fake awaits** |
| `wait(...)` unavailable in async context | Legacy XCTest wait? | Use `await fulfillment(of:)` or Swift Testing |
| Core Data concurrency warning | `NSManagedObject` crossing contexts? | Pass `NSManagedObjectID` or map to a Sendable value type |
| `@Observable` isolation/Sendable error | Right actor annotated? | `@MainActor` on UI state; pass Sendable snapshots across boundaries |
| `Thread.current` unavailable in async context | Debugging by thread? | Think in isolation; use Instruments and debugger |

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

- **A Task's starting isolation depends on its synchronous prefix** (from `{` to first `await`): if the prefix needs main thread (e.g. `self.isLoading = true`), keep inherited `@MainActor`; otherwise `Task { @concurrent in ... }` and hop to main only for UI updates.
- Background work that must leave caller isolation: async function marked `@concurrent`; work safe to inherit caller isolation: `nonisolated`.

## 5. Required checks

1. Verify build settings before interpreting diagnostics.
2. One error category at a time (e.g. clear all Sendable issues first); build clean before moving on; don't mix unrelated fixes in one commit.
3. Run tests, especially actor, lifecycle and cancellation tests; prefer Swift Testing for new tests.
4. Verify performance claims with Instruments; don't guess.
5. Long-running tasks must be releasable and cancellable; check `Task.isCancelled` in long loops.
6. No semaphores or ad-hoc locks in async contexts; express ownership with actor or `Mutex`.
7. **Never block main thread waiting on async work**: `DispatchSemaphore.wait()` on main for a `Task { }` deadlocks.
8. **Every continuation resumes exactly once on every callback path**: twice crashes, never hangs the caller forever.
9. When converting closures to async, watch lifetime issues from strong `self` in tasks.

## Swift 6 migration loop

Build → fix one category → rebuild clean → run tests → next file/module. Fix any new warnings a fix introduces first; no batch mixed changes.

## Sources

Distilled from [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) (Antoine van der Lee, MIT).
