---
name: kkui-style
description: Pick a style, palette, type scale and spacing that avoid AI defaults. Use when starting a new screen or app, or redoing its look.
---

# UI style

Goal: a UI that looks like this product's own, not an "AI-generated SaaS template". Every decision needs a reason; unjustified defaults (indigo/violet, Inter, `rounded-2xl`, three feature cards) make it look generated. The values below are defaults for projects without a design system, not standards; contrast and touch-target numbers are the exceptions (sources in `kkui-review`'s rules.md).

## 1. Check what exists

Read theme/token files (Tailwind config or `@theme`, CSS variables, Compose `Color.kt`/`Theme.kt`/`Type.kt`, iOS Asset Catalog and style constants), component library and existing screens. If a design system exists, follow it and fill only gaps; don't start a new one for one screen. Steps below apply only when none exists or the user wants a redesign.

## 2. Set direction

Clarify three things, asking the user if unknown (one question at a time): product type and industry; who uses it and in what context; existing brand colors or references. Then:

1. Find the closest row in [styles.md](styles.md)'s category table; pick one main style, at most one secondary.
2. Write a three-line design brief in the plan or reply: tone (three adjectives), references (one or two real products), explicit don'ts.
3. If the user gave references or brand guidelines, they win; the category table is only a reminder.

## 3. Palette

- **Primary from the brand**: use the brand color; without one, pick a hue from the category table's color direction, avoiding defaults (`#6366F1`, `#4F46E5`, `#7C3AED`, `#8B5CF6`, `#3B82F6`, `#2563EB`). A purple brand may use purple, but its own purple.
- **Generate a scale**: one hue, 50–950 steps. Web: `oklch()` with fixed hue, varying lightness; Android: Material Theme Builder from a seed color into a Material 3 palette, optionally dynamic color on Android 12+; iOS: light and dark values per color in Asset Catalog.
- **Neutrals tinted toward primary**: shift grays slightly toward the primary hue; more distinctive than pure gray or Tailwind slate.
- **Limited roles**: primary, one optional accent, neutral scale, four semantic colors (success/warning/error/info). Accent used for one thing only.
- **Dark theme defined separately**: desaturate, lighten; dark gray not pure black; surfaces layered by lightness.
- **Verify**: run `node <path to kkui.js> contrast <fg> <bg>` on main fg/bg pairs; body ≥ 4.5:1, large text and icons ≥ 3:1, in both light and dark.

## 4. Typography

- **Native apps use system fonts**: Android via `MaterialTheme.typography` (Roboto or brand font); iOS system font with Dynamic Type styles. Swap brand fonts globally in the theme, not per component.
- **Web**: headings and body may share one family, hierarchy via weight and size; for personality, pair a distinctive heading font with a steady body font. Inter isn't wrong, just don't pick it only because it's default.
- **Chinese**: font stack `"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Noto Sans SC", "Microsoft YaHei", sans-serif`; body line height ~1.6, no italics, no letter-spacing.
- **Type scale**: fixed set (e.g. 12/14/16/18/24/32/40), each with a purpose; headings 600–700, body 400, labels 500.

## 5. Spacing, radius, shadow

- Spacing on a 4/8 scale, tight within groups, loose between; on large screens widen side margins and cap content width.
- One radius scale, varying with element size; nested inner radius = outer radius − padding. Base on style: Swiss minimal near-square, friendly products rounder, but not `rounded-2xl` everywhere.
- At most three shadow tiers, neutral colored, for elevation; dark mode uses surface lightness instead of shadows.

## 6. Layout

- Content first: decide the one thing the screen must get done; lead with the most convincing content (real screenshots, data, examples); no "hero + three feature cards + testimonials + pricing" template.
- One primary action per screen; give content of different weight different size and position; no need for everything symmetric or centered.
- Design with real data and copy; cover empty, loading, error and overlong text.

## 7. Platform conventions

- **Android**: Material 3 components (top app bar, navigation bar, FAB, bottom sheet), edge-to-edge and predictive back, 48dp touch targets. Compose details in `kkandroid`.
- **iOS**: NavigationStack/TabView, SF Symbols, system fonts and semantic colors, 44pt touch targets; Liquid Glass only on user request. Details in `kkios`.
- **Web**: responsive breakpoints, semantic HTML, visible focus, respect reduced motion. Details in `kkfrontend`.

## 8. Before delivery

1. Write chosen colors, fonts, spacing, radii into the project's theme/token files; components reference tokens only.
2. Run `kkui.js scan` on new UI files; P0, P1 to zero.
3. Self-check against `kkui-review`'s [AI tells checklist](../kkui-review/ai-tells.md), then run the project's build and tests per `kkverify`; view it running if possible.

## Sources

Style directions and category table distilled from [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (MIT): `data/styles.csv`, `data/products.csv`, `data/ui-reasoning.csv`, `data/typography.csv`. Most concrete values in the original's palettes are Tailwind defaults; only color directions are kept, with palettes derived from the brand color. The original's purple primary for AI products is replaced with a neutral base plus brand accent.
