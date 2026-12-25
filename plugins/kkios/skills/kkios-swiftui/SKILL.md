---
name: kkios-swiftui
description: SwiftUI correctness, modern APIs, data flow, navigation and performance. Use when writing, reviewing or refactoring SwiftUI code.
---

# SwiftUI

Check deployment target, Swift version and default actor isolation before applying version-specific advice; use new APIs only if the target supports them, or with `#available` plus fallback. Don't change the deployment target. For features/bug fixes, make only the requested change; list incidental modernizations as suggestions, don't apply them.

## 1. Hard rules (always bugs)

- `@State` always `private`; initialize each `@State` in one place only. How it behaves depends on the Xcode that builds it:
  - Xcode 26 and earlier (property wrapper): the default value expression runs every time the parent rebuilds the view, so don't put a costly object or side effect there; create it in `.task`.
  - Xcode 27+ (macro): the default value is created once, lazily. If the property has an inline default, a value assigned in `init` is silently discarded: drop the default when `init` supplies it.
- `@Binding` only when a child must mutate parent state; don't store changing parent-passed values in `@State`.
- iOS 17+: owned `@Observable` → `@State`; injected needing bindings → `@Bindable`; shared → `@Environment`. Legacy `ObservableObject`: owned → `@StateObject`, injected → `@ObservedObject`.
- Mark `@Observable` classes `@MainActor` unless default isolation is already MainActor.
- `ForEach` identity comes from the element and is stable: **no `.indices`, `\.offset`**, no `UUID()` in `body`, no ids derived from editable content; no `id: \.self` on large structs.
- Inside `List`, each `ForEach` element yields a constant number of views: no lopsided `if`, no `AnyView`, filter in the model. Otherwise `List` must build every row up front.
- `.animation(_:value:)` must have `value`.
- `@FocusState` always `private`.
- Display scale from `@Environment(\.displayScale)`, not `UIScreen.main`; don't double-apply `safeAreaInsets`.
- No `@AppStorage` inside `@Observable` classes: the macro can't observe a wrapped property, so views don't update. Keep it in the view, or use a stored property that writes `UserDefaults` in `didSet`.
- Previews use built-in mock data, no network or real services.

## 2. Modern APIs (replace deprecated)

Many old APIs are soft-deprecated (no Xcode warning); a clean build doesn't mean modern APIs. "From" is the iOS version the replacement needs: below it keep the old API or use `#available`.

| Old | New | From |
|----|----|----|
| `foregroundColor()` | `foregroundStyle()` | 15 |
| `accentColor()` | `tint()` | 15 |
| `cornerRadius()` | `clipShape(.rect(cornerRadius:))` | any |
| `tabItem()` | `Tab` API, `TabView(selection:)` bound to an enum | 18 |
| `onChange(of:) { newValue in }` one-param | zero- or two-param version | 17 |
| `NavigationView` | `NavigationStack` / `NavigationSplitView` | 16 |
| `NavigationLink(destination:)` | `navigationDestination(for:)` | 16 |
| `.navigationBarLeading/Trailing` | semantic `.cancellationAction`, `.confirmationAction`, `.primaryAction` etc. | 14 |
| `overlay(view)`, `background(view)`, `mask(view)` | closure versions | 15 |
| hand-written `EnvironmentKey` | `@Entry` macro (Xcode 16+) | any |
| `AnimatableModifier`, hand-written `animatableData` | `@Animatable` macro (Xcode 26+) | any |
| `PreviewProvider` | `#Preview` (Xcode 15+) | any |
| `showsIndicators: false` | `.scrollIndicators(.hidden)` | 16 |
| `Text("a") + Text("b")` | interpolation `Text("\(a)\(b)")` (keeps localization key) | any |
| `UIImpactFeedbackGenerator` | `sensoryFeedback()` | 17 |
| `UIViewRepresentable` wrapping `WKWebView` | native `WebView` | 26 |
| `GeometryReader` for sizing/positioning | prefer `containerRelativeFrame()`, `visualEffect()`; `Layout` | 17; 16 |
| `String(format: "%.2f")`, manual date formatting | `FormatStyle`: `Text(value, format: .number.precision(...))`, `Text(date, format: .dateTime...)` | 15 |
| `DispatchQueue.main.async`, `Task.sleep(nanoseconds:)` | async/await, `Task.sleep(for:)` | 16 |

## 3. View structure

- Treat each `View` type as an invalidation boundary: pass only data it reads; keep fast-changing dependencies in the smallest subtree.
- Don't split `body` with computed properties/methods returning `some View`; extract separate `View` structs (one file each). Small same-concern helpers that stay short when inlined may remain.
- No inline button actions/business logic in `body` or `task()`; extract to methods or the view model for testability.
- Keep view initializers light; heavy work in `task()`; async work in `task()`, not `onAppear()` (auto-cancels on disappear).
- Pass `action:` directly instead of wrapping in a closure: `Button("Add", systemImage: "plus", action: add)`.
- Remove `Group` wrapping a single view; avoid `AnyView` (use generics, `@ViewBuilder` params, or subviews).
- Multi-line input with placeholder: `TextField(axis: .vertical)`, not `TextEditor`; numeric input binds to numeric types with `format:`.
- Chain animations with `withAnimation { } completion: { }` (iOS 17+), not delays; everything tappable is `Button`, not `onTapGesture` (unless tap location/count needed).

## 4. Data flow

- Shared data in `@Observable` classes (iOS 17+); below that `ObservableObject`/`@Published` is the right tool.
- Value types stored in `@Observable` conform to `Equatable` so same-value assignments don't notify (built with Swift 6.2+; older `@Observable` macros notify on every assignment).
- Reading a computed property depends on every stored property it uses; reading a stored struct depends on the whole struct.
- Window-level UI state (selected tab, nav path) in scene-root `@State` or `@SceneStorage`, not `@AppStorage` or singletons, or windows interfere.
- SwiftData with CloudKit: no `@Attribute(.unique)`; properties have defaults or are optional; relationships always optional.

## 5. Navigation and presentation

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

Distilled from [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill) (Paul Hudson, MIT) and [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill) (Antoine van der Lee, MIT). API availability and `@State` behavior checked against Apple's documentation and TN3211 (December 2026).
