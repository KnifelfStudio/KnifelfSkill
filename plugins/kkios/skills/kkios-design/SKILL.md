---
name: kkios-design
description: iOS accessibility, adaptive windows, safe areas, toolbars and localization. Use for Dynamic Type, VoiceOver, iPad or foldable resizing, tab bars, or translated and right-to-left UI.
---

# iOS UI: accessibility, adaptivity, localization

## 1. Accessibility

- No hard-coded font sizes; use Dynamic Type (`.font(.body)` etc.); custom sizes via `@ScaledMetric` (iOS 26+: `.font(.body.scaled(by:))`). Read `@Environment(\.dynamicTypeSize)`, not legacy `sizeCategory`.
- **Icon buttons need text too**: `Button("Add User", systemImage: "plus", action: add)`; icon-only display leaves the text for VoiceOver. Same for `Menu`.
- Images: decorative → `Image(decorative:)` or `accessibilityHidden()`; meaningful → `accessibilityLabel()`.
- When `accessibilityReduceMotion` is true, replace large motion with fades.
- When color carries meaning, respect `accessibilityDifferentiateWithoutColor` and add icons, patterns or strokes.
- Buttons with frequently changing text (e.g. live prices): add `accessibilityInputLabels()` for Voice Control.
- Tappable things are `Button`; if `onTapGesture` is unavoidable, add `.accessibilityAddTraits(.isButton)`.
- Tap targets 44×44 pt (Apple's default size; its stated minimum is 28×28).
- Text never below 11 pt, Apple's minimum. That is `.caption2` at default size, so keep it for incidental text.

## 2. Design rules

- Fonts, spacing, corner radii, animation durations in one shared constants enum, app-wide.
- No hard-coded padding/stack spacing unless required; bold via `bold()`, not `fontWeight(.bold)`; don't sprinkle `.semibold`.
- Empty states: `ContentUnavailableView` (iOS 17+) (`.search` for no results; includes the query automatically).
- Icon + text inline: `Label`; hierarchy colors via system secondary/tertiary styles, not manual opacity; no `UIColor` in SwiftUI.
- Wrap `Slider` etc. inside `Form` in `LabeledContent`.
- Shapes near screen/panel edges (iOS 26+): `ConcentricRectangle()` so corners follow the container.
- Adopt Liquid Glass only when the user explicitly asks.

## 3. Resizable windows and foldables

Window size can change anytime during a scene's life: iPad windows resize freely; foldable iPhone Duo changes available space when opened/closed (outer screen wide and short, inner screen regular).

- Layout by `horizontalSizeClass`/`verticalSizeClass`, not device type or orientation; test expanded layout with `== .regular` (size classes are optional; `!= .compact` treats nil as wide).
- Screens assuming content fits (sign-up, purchase, onboarding) must scroll or offer alternatives via `ViewThatFits` (iOS 16+).
- Keep functionality and element state the same between displays: when size classes switch view hierarchies, hold selection and navigation path above both.
- **Every feature reachable at every window size**; never drop a feature for compact layout.
- Get available space via `containerRelativeFrame()`, `visualEffect()` (iOS 17+), `onGeometryChange` or `GeometryReader`, not `UIScreen.main` (deprecated; foldables have two screens).
- iPhone Duo's inner screen, by SDK the app was built with: iOS 26 or earlier, a centered window with empty space around it; 27, most of the screen; 27.1, the full screen with vertical bars. Build with 27.1 when available, and check every screen with vertical bars before shipping.

## 4. Safe areas

- Remove fixed padding mimicking system safe areas (e.g. bottom padding for the Home indicator); the system handles it and sizes vary.
- Content that must extend beyond safe area: name the edge, `.ignoresSafeArea(edges: .top)`.
- iOS 26+: custom bottom action bars via `safeAreaBar()`, not `ZStack` with guessed padding; images extending behind sidebars via `backgroundExtensionEffect()`.

## 5. Tab bars and toolbars

- Use system `TabView` and toolbars; iPhone Duo's outer screen can merge them into a vertical bar; custom bars won't relocate.
- Every tab and toolbar button gets both text and icon.
- Use semantic placements (`.confirmationAction`, `.cancellationAction`, `.primaryAction`). In `NavigationSplitView`, declare toolbars on the column they control.
- iOS 27+: overflow via `ToolbarOverflowMenu`, not a custom ellipsis menu; high `visibilityPriority` for frequent actions and status items; `.topBarPinnedTrailing` only for the one prominent action such as Done. Any version: group related buttons in `ToolbarItemGroup`.
- Presentations: system sheet (with `presentationDetents()`), popover, alert; adjacent settings panels via `inspector` (iOS 17+; sidebar when wide, sheet when narrow).

## 6. Localization

- Keep the project's existing approach (`.strings` or String Catalog); migrate only on explicit request.
- New properties/params carrying UI text: `LocalizedStringResource` (iOS 16+).
- Text in packages/frameworks specifies bundle: `Text("Reading List", bundle: #bundle)`.
- Locale, calendar, time zone from environment (`@Environment(\.locale)` etc.), not `.current`, or previews and local overrides break.
- Translator comments for ambiguous copy and interpolation placeholders.
- Lists via `formatted()`, names via `PersonNameComponents`, filtering user text via `localizedStandardContains()`.
- Don't concatenate `Text` with `+`; interpolate.

## Verify

Check every screen, sheet and popover in iPad split view and resizing, foldable open/close (both screens, all orientations), largest Dynamic Type, VoiceOver, and right-to-left languages.

## Sources

Distilled from the accessibility, design, resizability, localization and other reference files of [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill) (Paul Hudson, MIT). API availability, iPhone Duo and size values checked against Apple's documentation (December 2026).
