---
name: kkui-review
description: "Read-only UI review for web, Android and iOS: accessibility, usability and AI-generated look, graded P0-P3. Use for \"review my UI\", accessibility or design audits, or screenshots."
argument-hint: "[files | screens | screenshot]"
---

# UI review

Read-only: produce a report, change no files. Fix per the report only after the user agrees.

## 1. Scope

Review the files, screens or changes the user names. If none named, review UI files in the current change (style, component, layout, Compose, SwiftUI files in `git diff --name-only`); if no changes, ask which screens. First read the project's design system (theme, color/type tokens, component library); judge against it.

## 2. Run the scanner

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/kkui-review/kkui.js" scan <dirs or files...>
```

Claude Code replaces `${CLAUDE_PLUGIN_ROOT}` with this pack's path. If the literal remains (other hosts), use the absolute path of `kkui.js` in this skill's dir.

| Arg | Purpose |
|------|------|
| `--min P1` | Only P1 and above |
| `--fail-on P1` | Exit 1 if any P1 or above; usable in CI |
| `--json` | Machine-readable output |
| `contrast <color1> <color2>` | Compute contrast; colors as `#RRGGBB`, `0xAARRGGBB` or `slate-500` |
| `rules` | List all rules |

Scanner hits are leads, not verdicts: open the code and confirm each before reporting. Note confirmed false positives in the report; with user consent, add a `kkui-ignore` comment on that line or the line above. Scanner skips test, preview-data and build-script dirs by default.

## 3. Manual review

The scanner sees only literals. Then check, in order:

1. **[rules.md](rules.md)**: ten rule categories, by priority from accessibility to charts, with per-platform values. Tags show which rules are standards; untagged ones are conventions, report them as advice.
2. **[ai-tells.md](ai-tells.md)**: AI tell checklist. Items the scanner catches name their rule; check the rest one by one (cards in cards, three identical feature cards, everything centered, uniform large radii, fake data, etc.).
3. **Web pages, frontend pack installed**: also load `kkfrontend-ui-review` and check its rules (focus, forms, i18n, hydration, etc.). Grade its findings by section 4 and put them in the same report; report an issue both lists catch once.

If the UI can run, look at it and state what you looked at: Web at 375, 768, 1440 widths and dark mode; Android via preview or screenshot, plus 200% system font and dark theme; iOS at largest Dynamic Type and dark mode. If you didn't see it running, say you only read code.

## 4. Severity

| Level | Meaning | Examples |
|------|------|------|
| P0 critical | Someone can't read or operate it | Body contrast < 4.5:1, icon button without accessible text, zoom disabled, keyboard can't reach, key action gesture-only |
| P1 high | Other WCAG A/AA failure, clear UX problem, or obvious AI look | Purple-blue gradient, emoji as icons, unchanged template palette, small touch targets, tiny text, focus ring removed |
| P2 medium | Polish; clearly better if fixed | Hard-coded colors/font sizes, glassmorphism overuse, gradient text, glow shadows, cliché copy, reduced motion unhandled |
| P3 low | Taste | Sparkle icon as AI marker, hover scale/lift |

The grades are this pack's own, not WCAG's: WCAG AA needs every A and AA criterion met, so never claim conformance from a P0-free report. P0 and P1 should be fixed before release; P2/P3 are the user's call. Separate "broken" from "I prefer": the latter is at most P3.

## 5. Report format

```
UI review: <scope>
Verdict: ship / fix P0, P1 then ship / needs rework
AI look: heavy / medium / light (one sentence on the main spots)
Checked: scanner (N files), files read, screens and states viewed live

P0
- file:line observation → why it's a problem → fix
P1 …  P2 …  P3 …

Done well (keep)
- …
```

Each item: observation, then rationale, then fix; fixes cite the project's own tokens and components. If nothing found, write "no findings"; don't pad. No preamble.

## 6. When fixing

After user consent, fix P0 → P1 → P2. If removing AI look needs a change of direction (new primary color, font, layout), set direction via `kkui-style` first; no piecemeal replacements. After fixing, rerun the scanner until P0/P1 are zero, and run the project's tests and build per `kkverify`.

## Sources

Rules, grading approach and pre-delivery checklist distilled from [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (MIT): `references/quick-reference.md`, `references/pro-rules.md`, the anti-pattern columns of `data/ux-guidelines.csv`, `data/app-interface.csv`, `data/ui-reasoning.csv`, and the report structure of the design-review agent in `stack/`. Scanner written from scratch.
