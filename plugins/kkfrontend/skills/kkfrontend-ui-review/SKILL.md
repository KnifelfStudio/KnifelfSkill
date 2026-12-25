---
name: kkfrontend-ui-review
description: "Web UI checklist: accessibility, focus, forms, motion, i18n, hydration. Use when writing web pages; to review them start from kkui-review if installed, which includes this list."
---

# UI quality review

**Writing pages**: apply the rules below as you write; no report.

**Reviewing** has one entry: when `kkui-review` is installed and you didn't come from it, load it instead; it brings you back here for web pages. Coming from it, use the rules below and put findings in its report.

Reviewing without it: read the user-specified files (ask if none), check each category below. Read-only review; edit only after user approval.

CSS and HTML features below: check them against the project's supported browsers (browserslist, `package.json`) before calling a missing one a finding. Many rules are Vercel's conventions, not standards; the project's own design system wins.

## Rules

**Accessibility**: icon-only buttons need `aria-label`; form controls need `<label>` or `aria-label`; `<button>` for actions, `<a>` for navigation, never `<div onClick>`; images need `alt` (decorative `alt=""`), decorative icons `aria-hidden="true"`; async notices (toasts, validation) use `aria-live="polite"`; semantic HTML before ARIA; contiguous heading levels plus a skip-to-main link; captions or text for meaningful media.

**Focus**: visible focus styles on interactive elements; no bare `outline: none` without replacement; `:focus-visible` not `:focus`; `:focus-within` for compound controls; sticky bars and overlays must not hide the focused element.

**Forms**: inputs have `autocomplete` and meaningful `name`; correct `type` and `inputmode`; **never block paste**; clickable labels; spellcheck off for email, codes, usernames; checkbox/radio text and control share one hit area; submit stays enabled until the request starts, shows loading during it; errors beside fields, focus first error on submit; warn before leaving with unsaved changes.

**Motion**: honor `prefers-reduced-motion`; animate only `transform` and `opacity`; no `transition: all`; correct `transform-origin`; animations interruptible by user input; autoplay over 5s must be pausable.

**Typography**: ellipsis character `…`; loading text ends with `…`; `font-variant-numeric: tabular-nums` for number columns; `text-wrap: balance` for headings; non-breaking space between number and unit.

**Content**: containers handle very long text (truncate, line clamp or word break); flex children need `min-w-0` to truncate; empty states for empty strings/arrays; consider short, medium and very long user input.

**Images**: `<img>` with explicit width/height against layout shift; `loading="lazy"` below the fold; `fetchpriority="high"` for critical above-the-fold images.

**Performance**: virtualize long lists (over ~50 items, sooner if rows are heavy) with the library already installed; no layout reads during render (`getBoundingClientRect`, `offsetHeight`, etc.); batch DOM reads/writes, don't interleave; controlled inputs cheap per keystroke; `preconnect` CDN domains; `preload` critical fonts with `font-display: swap`; muted looping video instead of GIF.

**Navigation and state**: filters, tabs, pagination, expanded state reflected in URL for deep links; links are `<a>` supporting Ctrl/Cmd-click and middle-click; destructive actions need confirmation or undo, never immediate.

**Touch**: `touch-action: manipulation`; `overscroll-behavior: contain` in modals and drawers; disable text selection while dragging; gestures need click and keyboard alternatives; careful with `autoFocus` on mobile.

**Layout and theme**: full-screen layouts use `env(safe-area-inset-*)` for notches; avoid extra scrollbars; flex/grid layout, not JS measurement; dark theme sets `color-scheme: dark` on `<html>`, `theme-color` matches background, native `<select>` gets explicit foreground/background colors.

**i18n**: dates, numbers, currency via `Intl.*`, no hand formatting; detect language from `Accept-Language`/`navigator.languages`, not IP; `translate="no"` on brand names and code identifiers.

**Hydration safety**: inputs with `value` need `onChange`, else `defaultValue`; guard date/time rendering against server/client mismatch.

**Interaction states and copy**: buttons and links have hover feedback; hover/active/focus more prominent than rest; specific button text ("Save API key", not "Continue"); error messages say how to fix, not just what failed.

## Always-report anti-patterns

Disabled zoom (`user-scalable=no`, `maximum-scale=1`), blocked paste, `transition: all`, removed outline without focus style, click navigation without `<a>`, `div`/`span` with click handlers, images without dimensions, unvirtualized large-array `.map()`, inputs without labels, icon buttons without `aria-label`, hand-written date/number formatting, unjustified `autoFocus`, gesture-only actions.

## Output format

Only when used without `kkui-review`; same grades as that skill. Group by P0 (someone can't read or operate it), P1 (clear UX problem, or another WCAG A/AA failure), P2 (polish), P3 (taste). One line each: `file:line observation → why it's a problem → fix`. End with the files checked. Nothing found: "no findings". No preamble.

## Sources

Distilled from Vercel's Web Interface Guidelines via [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/web-design-guidelines` (MIT; original spec at [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines)); rewritten.
