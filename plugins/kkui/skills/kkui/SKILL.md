---
name: kkui
description: "UI help for web, Android and iOS: review a screen or pick a style without the AI look. Use for new screens, UI reviews, or when a UI looks AI-generated or templated."
---

# UI pack entry

Goal: no UI defects, and no sign of an AI template. Workflow still follows the general skills (kkclarify, kkplan, kkverify, kkreview); this covers visual and UX quality only. The project's existing design system wins; fill only its gaps.

## Specialist skills

| Situation | Load |
|------|------|
| Review an existing UI, a UI change or screenshot; user says it has AI look, looks templated or unprofessional | `kkui-review` |
| New screen/app or redesign; deciding style, palette, fonts, spacing | `kkui-style` |

For new UI: set direction with `kkui-style` first, run `kkui-review` before delivering.

## Split with platform packs

This pack owns cross-platform visual/UX rules, AI tells and style choice. Platform details live in their packs; use them together when installed, no duplication here:

- Web: accessibility, forms, focus, i18n details in `kkfrontend-ui-review`; `kkui-review` loads it for web pages, so the user gets one report.
- iOS: Dynamic Type, VoiceOver, window adaptivity, Liquid Glass usage in `kkios`'s UI skill.
- Android: Compose performance, edge-to-edge and large screens in `kkandroid`.

Without the platform pack, `kkui-review`'s rule list still covers each platform's most critical items.

## Static scanner kkui

`kkui.js` in the `kkui-review` dir: zero deps, needs only `node`, read-only, offline. Finds statically detectable AI tells and defects (purple-blue gradients, template palettes, emoji as icons, low contrast, unlabeled icon buttons, small touch targets, hard-coded font sizes/colors, etc.), reported as `file:line` with P0–P3. Usage in `kkui-review`. Works as usual when ultracode is on.

## Sources

Rules and style knowledge distilled from [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (Next Level Builder, MIT): its UX rule table, native-app pro rules, pre-delivery checklist, style library and per-category anti-patterns. Rewritten, adding the review flow, grading and scanner the original lacks.

Not copied, and why:

- **Palettes**: 179 of the original's 194 palettes use Tailwind defaults as primary; for the "AI/chatbot" category it recommends purple `#6366F1`/`#7C3AED`, while its own anti-pattern table lists "AI purple/pink gradients" 14 times. This pack treats default palettes as a main source of AI look, so it keeps only "color direction by category" and derives palettes from the brand color.
- **Python search script and 1.3 MB CSV library**: need Python, little use in review. Kept: distilled rules and a compact style table.
- **Installer, MCP config, permissions**: the original's `cli/` installer, `.mcp.json` in `stack/` (an MCP server pulling latest each run), permission-loosening `settings.json` and `setup.sh` were not brought over. No telemetry was found in the original (checked at 5d580c3, 2026-12-25).
