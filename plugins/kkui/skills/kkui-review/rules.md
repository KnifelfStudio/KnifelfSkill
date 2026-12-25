# UI rules (ten categories, by priority)

Default severity in parentheses. Values per platform: Web px, Android dp/sp, iOS pt. Stricter project design-system rules win.

Where a rule comes from: `[SC x.y.z A/AA/AAA]` is a WCAG 2.2 success criterion, `[Apple]` the Human Interface Guidelines, `[Material]` Material Design or Compose Material 3. **No tag: a house convention or a design-practice rule of thumb.** Report those as advice, never as a standard violated, and let the project's own values win.

## 1. Accessibility (mostly P0)

- Body contrast ≥ 4.5:1; large text (≥ 24px or 18.66px bold), icons and control borders ≥ 3:1; test dark mode separately, don't infer from light. (P0) [SC 1.4.3 AA, 1.4.11 AA]
- Icon-only buttons need accessible text: Web `aria-label`, Compose `contentDescription`, SwiftUI `Button("Delete", systemImage:)` or `.accessibilityLabel`. Decorative icons hidden from screen readers. (P0) [SC 1.1.1 A, 4.1.2 A]
- Never color alone: errors, success, selection, chart categories also get icon, text or shape. (P0) [SC 1.4.1 A]
- Keyboard completes every action, no focus traps. (P0) [SC 2.1.1 A, 2.1.2 A]
- Focus order follows meaning; focus ring visible; sticky bars and overlays never hide the focused element entirely, better not at all. (P1) [SC 2.4.3 A, 2.4.7 AA, 2.4.11 AA, 2.4.12 AAA]
- Follow system font size: Web doesn't block zoom; Android uses sp and tests 200%; iOS uses Dynamic Type and tests largest. No lost content or overlap when enlarged. (P0) [SC 1.4.4 AA: 200%]
- Respect reduced motion: Web `prefers-reduced-motion`, iOS `accessibilityReduceMotion`, Android still usable at animation scale 0. (P1) [SC 2.3.3 AAA]
- Drag/swipe actions have a single-tap alternative. (P1) [SC 2.5.7 AA, 2.5.1 A]
- Login allows password managers and paste; don't block pasting codes. (P1) [SC 3.3.8 AA]
- Moving content that starts by itself and lasts over 5 s can be paused, stopped or hidden. (P1) [SC 2.2.2 A]

## 2. Touch and interaction (P0–P1)

- Touch targets: iOS 44×44pt [Apple default; its minimum is 28×28], Android ≥ 48×48dp [Material], Web ≥ 24×24px or spaced apart [SC 2.5.8 AA]; 44px on touch pages [SC 2.5.5 AAA]. Small icons: enlarge hit area, don't shrink buttons. (P1)
- Adjacent tappables ≥ 8dp/8px apart. (P2)
- Press feedback within 100ms: ripple, highlight, opacity. Pressed state must not change layout size. (P2)
- Key actions never hover- or gesture-only; provide visible controls. (P0)
- During async actions, button shows loading and blocks double submit; > 1s use skeleton or progress, not a long spinner. (P1)
- Don't override platform gestures: iOS edge swipe back, Android predictive back, pinch zoom. (P1)
- Tappable looks tappable (Web `cursor: pointer`); non-tappable doesn't look like a button. (P2)

## 3. Perceived performance (P1–P2)

- Reserve size for images/async content; no layout jumps (Web width/height or `aspect-ratio`). (P1)
- Long lists (over ~50 items) lazy/virtualized: Compose `LazyColumn`, SwiftUI `List`/`LazyVStack`. (P1)
- No long blank while fonts load (`font-display: swap`); preload only critical fonts. (P2)
- Animate only `transform`/`opacity` (or platform layer equivalents), not size/position. (P2)
- Slow network/offline: show notice and degrade. (P2)

## 4. Consistent style (P1–P2)

- Style matches product type; one style app-wide; don't casually mix flat with skeuomorphic, or glassmorphism with brutalism. (P1)
- One icon library, consistent stroke, radius and fill; don't mix outline and filled icons at one level. (P2)
- Shadows/elevation from a fixed set of tiers (card, overlay, dialog), not per-spot values. (P2)
- One primary action per screen; secondary actions visibly a step weaker. (P1)
- Prefer system/component-library native controls; customize only for brand needs. (P2)
- Glassmorphism only to signal "a layer behind you can return to" (overlays, bottom sheets, nav bars), not decoration. (P2)
- Design light and dark themes together, not dark as inverted light. (P2)

## 5. Layout and adaptivity (P1)

- Web: `width=device-width, initial-scale=1`, zoom allowed; no horizontal scroll at 320px [SC 1.4.10 AA]; `min-height: 100dvh` not `100vh`. (P0–P1)
- Fixed breakpoints (e.g. 375/768/1024/1440); max content width on large screens; long text 60–75 chars per line (CJK ~35–45). (P2)
- Spacing on a 4/8 scale; tight within groups, loose between. (P2)
- Fixed top/bottom bars and FABs leave room for content; avoid notch, Dynamic Island, gesture bar (safe area, `WindowInsets`). (P1)
- No nested same-direction scroll areas. (P1)
- Works in landscape and portrait [SC 1.3.4 AA] and on tablets: Android large screens use navigation rail or sidebar, iPad `NavigationSplitView`. (P2)
- Hierarchy via size, spacing, contrast, not color. (P2)
- Long tags/badges/filter chips wrap before truncating; truncated text viewable in full. (P2)

## 6. Type and color (P1–P2)

- Body: Web 16px, Android 14–16sp, iOS `.body` (17pt). Minimum: iOS 11pt [Apple], Android 11sp [Material `labelSmall`], Web 12px. (P1)
- Body line height 1.5–1.75 (CJK ~1.6). (P2)
- Use platform type scales: Material 3 display/headline/title/body/label, iOS text styles; no hard-coded sizes in components. (P2)
- Weight for hierarchy: headings 600–700, body 400, labels 500. (P2)
- Colors via semantic tokens (primary, surface, onSurface, error); no hard-coded values in components. (P2)
- Dark mode: desaturated, lightened tones on dark gray; dividers and states visible in both themes. (P2)
- Tabular numerals for number columns, prices, timers to avoid jitter. (P3)
- Wrap rather than truncate; truncation uses ellipsis with full text viewable. (P2)

## 7. Motion (P2)

- Motion conveys cause and effect (where from, where to); at most one or two elements animating at once per view. (P2)
- Duration by distance and complexity, from global duration/easing tokens; exit faster than enter (~60–70%). (P2)
- Animations interruptible and never block input. (P1)
- Dialogs/bottom sheets emerge from their trigger; forward and back directions consistent. (P3)
- Looping decorative animations respect reduced motion. (P2)

## 8. Forms and feedback (P1)

- Every input has a visible label, not just placeholder. (P1) [SC 3.3.2 A]
- Errors in text beside the field, stating cause and fix [SC 3.3.1 A, 3.3.3 AA]; on failed submit focus first error or the error summary; errors clear as soon as fixed. (P1)
- Validate on blur, not before the user types; keep entered data after failed submit. (P1)
- Right keyboard type and autofill (`type`/`inputmode`/`autocomplete`, `KeyboardOptions`, `textContentType`). (P2)
- Destructive actions confirm or allow undo, use danger color, separated from primary action. (P1)
- Empty states explain and offer a next step; no blank screen. (P2)
- Toasts don't steal focus; critical errors don't auto-dismiss. (P2)

## 9. Navigation (P1)

- Bottom nav: Android 3–5 items [Material]; iOS few enough that no "More" tab appears [Apple]. Icon plus text, current item highlighted; top-level pages only. (P1)
- Predictable back; restore scroll position, filters and input on return. (P1)
- Platform conventions: iOS bottom tab bar; Android Material 3 top app bar plus navigation bar; sidebar on large screens. (P2)
- Don't mix tabs, sidebar and bottom nav at one level. (P2)
- Dialogs/bottom sheets have an obvious close; don't use dialogs for main-flow navigation. (P1)
- Main screens deep-linkable. (P2)
- Dangerous actions (delete account, sign out) separated from normal nav items. (P2)

## 10. Charts and data (P2)

- Chart type fits data: trends line, comparison bar, proportion pie with ≤ 5 categories. (P2)
- Never color alone for series; add legend, direct labels or patterns; avoid red/green-only distinction. (P1) [SC 1.4.1 A]
- Provide a table or text summary for screen readers; data points keyboard-accessible. (P2)
- Loading, empty and error states. (P2)
- Axes with units, low-contrast gridlines, locale-formatted numbers. (P3)
