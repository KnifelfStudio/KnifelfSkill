---
name: ks-ios-swiftui
description: SwiftUI correctness, modern APIs, data flow, navigation and performance. Use when writing, reviewing or refactoring SwiftUI code.
---

# SwiftUI

Check deployment target, Swift version and default actor isolation before applying version-specific advice; use new APIs only if the target supports them, or with `#available` plus fallback. Don't change the deployment target. For features/bug fixes, make only the requested change; list incidental modernizations as suggestions, don't apply them.

## 1. Hard rules (always bugs)

- `@State` always `private` (from Xcode 27 `@State` is a macro; non-private initial expressions re-run when the parent rebuilds); initialize each `@State` in one place only.
- `@Binding` only when a child must mutate parent state; don't store changing parent-passed values in `@State`.
- iOS 17+: owned `@Observable` → `@State`; injected needing bindings → `@Bindable`; shared → `@Environment`. Legacy `ObservableObject`: owned → `@StateObject`, injected → `@ObservedObject`.
- Mark `@Observable` classes `@MainActor` unless default isolation is already MainActor.
- `ForEach` identity comes from the element and is stable: **no `.indices`, `\.offset`**, no `UUID()` in `body`, no ids derived from editable content; no `id: \.self` on large structs.
- Each `ForEach` element yields a fixed number and kind of views; each `List` row is one view.
- No closures in custom `@Environment`/`@FocusedValue` keys; `@Entry` defaults must be stable (no `Model()`, `Date()`, `UUID()`).
- `.animation(_:value:)` must have `value`.
- `@FocusState` always `private`.
- Display scale from `@Environment(\.displayScale)`, not `UIScreen.main`; don't double-apply `safeAreaInsets`.
- No `@AppStorage` inside `@Observable` classes (doesn't trigger UI updates).
- Previews use built-in mock data, no network or real services.

## 2. Modern APIs (replace deprecated)

Many old APIs are soft-deprecated (no Xcode warning); a clean build doesn't mean modern APIs. Common replacements:

| Old | New |
|----|----|
| `foregroundColor()` | `foregroundStyle()` |
| `accentColor()` | `tint()` |
| `cornerRadius()` | `clipShape(.rect(cornerRadius:))` |
| `tabItem()` | `Tab` API, `TabView(selection:)` bound to an enum |
| `onChange(of:) { newValue in }` one-param | zero- or two-param version |
| `NavigationView` | `NavigationStack` / `NavigationSplitView` |
| `NavigationLink(destination:)` | `navigationDestination(for:)` |
| `.navigationBarLeading/Trailing` | semantic `.cancellationAction`, `.confirmationAction`, `.primaryAction` etc. |
| `overlay(view)`, `background(view)`, `mask(view)` | closure versions |
| hand-written `EnvironmentKey` | `@Entry` macro |
| `AnimatableModifier`, hand-written `animatableData` | `@Animatable` macro |
| `PreviewProvider` | `#Preview` |
| `showsIndicators: false` | `.scrollIndicators(.hidden)` |
| `Text("a") + Text("b")` | interpolation `Text("\(a)\(b)")` (keeps localization key) |
| `UIImpactFeedbackGenerator` | `sensoryFeedback()` |
| `UIViewRepresentable` wrapping `WKWebView` (iOS 26+) | native `WebView` |
| `GeometryReader` for sizing/positioning | prefer `containerRelativeFrame()`, `visualEffect()`, `Layout` |
| `String(format: "%.2f")`, manual date formatting | `FormatStyle`: `Text(value, format: .number.precision(...))`, `Text(date, format: .dateTime...)` |
| `DispatchQueue.main.async`, `Task.sleep(nanoseconds:)` | async/await, `Task.sleep(for:)` |

## 3. View structure

- Treat each `View` type as an invalidation boundary: pass only data it reads; keep fast-changing dependencies in the smallest subtree.
- Don't split `body` with computed properties/methods returning `some View`; extract separate `View` structs (one file each). Small same-concern helpers that stay short when inlined may remain.
- No inline button actions/business logic in `body` or `task()`; extract to methods or the view model for testability.
- Keep view initializers light; heavy work in `task()`; async work in `task()`, not `onAppear()` (auto-cancels on disappear).
- Pass `action:` directly instead of wrapping in a closure: `Button("Add", systemImage: "plus", action: add)`.
- Remove `Group` wrapping a single view; avoid `AnyView` (use generics, `@ViewBuilder` params, or subviews).
- Multi-line input with placeholder: `TextField(axis: .vertical)`, not `TextEditor`; numeric input binds to numeric types with `format:`.
- Chain animations with `withAnimation { } completion: { }`, not delays; everything tappable is `Button`, not `onTapGesture` (unless tap location/count needed).

## 4. Data flow

- Shared data in `@Observable` classes; avoid new `ObservableObject`/`@Published`.
- Value types stored in `@Observable` conform to `Equatable` so same-value assignments don't notify.
- Reading a computed property depends on every stored property it uses; reading a stored struct depends on the whole struct.
- Prefer projected bindings from `$state`, `$binding`, `@Bindable` (incl. key paths) over `Binding(get:set:)` in `body`. When rewriting: setter fires on every write (even same value), `onChange` only on change; not interchangeable.
- Window-level UI state (selected tab, nav path) in scene-root `@State` or `@SceneStorage`, not `@AppStorage` or singletons, or windows interfere.
- SwiftData with CloudKit: no `@Attribute(.unique)`; properties have defaults or are optional; relationships always optional.

## 5. Navigation and presentation

- Don't mix `navigationDestination(for:)` and `NavigationLink(destination:)` in one hierarchy; register each data type's `navigationDestination` once per stack.
- Presentation tied to one optional value: `alert(_:item:)`, `confirmationDialog(_:item:)`, `sheet(item:)`.
- Alerts with only an OK button may omit buttons.
- Set a meaningful title even if hidden (iOS 18+: hide with `.toolbar(removing: .title)`).

## 6. Performance

- Conditional styling in modifier args (`.opacity(disabled ? 0.4 : 1)`), not `if/else` producing two views (changes structural identity); erase differing types with `AnyShapeStyle`.
- `body` runs often: move sorting/filtering out, derive via `let` from the source; if cached in `@State`, you own invalidation.
- Don't store `DateFormatter` properties for formatting; use `Text(date, format:)`.
- Large datasets in `ScrollView`: `LazyVStack`/`LazyHStack`.
- Pass each row only its element (`Row(item: item)`), not the whole store plus index, or any change refreshes all rows; a row's own model is created once and owned by the parent.
- Custom containers store built content (`@ViewBuilder let content: Content`), not escaping closures.
- Deep optimization (splitting models, passing only needed fields, isolating hot fields) only for confirmed perf issues or requested deep reviews; verify with Instruments.
- Consider downsampling large images loaded via `UIImage(data:)`.

## Review format

Group by file; each item: line number, rule violated, short before/after code. Skip clean files. End with top-priority fixes by impact (accessibility and correctness first, then deprecated APIs, then performance).

## Sources

Distilled from [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill) (Paul Hudson, MIT) and [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill) (Antoine van der Lee, MIT). iOS 27 and Xcode 27 items follow the originals' 2026 versions.
