# AI tells checklist

AI-generated UIs often look like one template: default palette, font, spacing, copy. Each item alone isn't wrong and doesn't prove a UI was generated; together they give the AI look. This is a taste checklist, collected from the source's anti-patterns and experience, not a measured standard. Check each row; rows with a rule name in "Scan" are caught by `kkui`, the rest are manual.

## Color

| Tell | How to spot | Fix | Scan |
|------|-------|------|------|
| Purple-blue gradient | Indigo/violet to blue or pink gradient on backgrounds, buttons, headings | Solid brand color; if a transition is needed, same hue light→dark | `ai-purple-gradient` |
| Default indigo/violet primary | `#6366F1`, `#7C3AED`, `indigo-600`, `violet-500` as primary | Derive primary from brand via `kkui-style` | `ai-purple-primary`, `ai-purple-usage` |
| Unchanged template palette | Android Studio template `Purple40`, `PurpleGrey80`, `Pink40`; old template `purple_500`, `teal_200` | Own palette, or dynamic color | `ai-template-palette` |
| Tailwind defaults as brand | Theme all `blue-600`, `slate-900` defaults, no own color | Customize at least primary and neutrals | manual |
| Gray on gray | Light gray text on light gray bg; secondary info nearly invisible | Secondary text ≥ 4.5:1 | `contrast`, `low-contrast-text` |
| Neon dark | Pure black bg with saturated cyan/purple/pink glow | Dark mode: desaturated tones, dark gray not pure black | `ai-glow-shadow` partly |

## Decoration

| Tell | How to spot | Fix | Scan |
|------|-------|------|------|
| Gradient text | Big headings with `bg-clip-text` gradient fill | Solid color; hierarchy via size and weight | `ai-gradient-text` |
| Blurred blobs, aurora bg | Absolutely positioned big circles with `blur-3xl`, or looping flowing gradients | Remove, or use product-relevant imagery | `ai-blob-background` |
| Glassmorphism everywhere | Cards, buttons, tags all translucent + blur | Only on overlays and nav bars that must show what's beneath | `ai-glass-everywhere` |
| Colored glow shadows | Zero-offset, big-blur, colored shadows | Neutral shadows, ≤ 3 tiers | `ai-glow-shadow` |
| Emoji as icons | 🚀 ✨ ⚡ 📊 in nav, buttons, feature cards | Project icon library, one stroke and fill style | `ai-emoji-icon` |
| Sparkles = AI | ✨ `Sparkles`, `AutoAwesome` on every AI feature | Icon or text naming the concrete action | `ai-sparkles` |
| Colored circle behind every icon | Every feature card top-left "light circle + icon" | Place icon directly, or content-relevant illustration | manual |
| Hover scale/lift | All cards `hover:scale-105 hover:-translate-y-1` | Only on clickable elements; feedback via color or border | `ai-hover-lift` |

## Layout

| Tell | How to spot | Fix |
|------|-------|------|
| Template landing page | Centered hero + subtitle + two buttons → three identical feature cards → testimonials → pricing → footer | Structure by what the product must say; lead with the most convincing content (screenshots, demo, data) |
| Three identical cards | Features, benefits, stats crammed into equal three-column cards | Size by content weight; use lists or tables where possible |
| Cards in cards | Bordered, shadowed cards inside cards | Group inner content with dividers or whitespace |
| Everything centered | Body, lists, forms center-aligned | Left-align body and forms; center only short headings |
| Uniform large radius | Everything `rounded-2xl` | Radius scales with size: small controls small, big containers larger; nested inner radius = outer radius − padding |
| Uniform spacing | Same big gap between all sections; groups indistinct | Tight within groups, loose between, 4/8 scale |
| Multiple primary buttons per screen | Every section has a prominent primary button | One primary action per screen; others secondary style |
| Fake data | Unsourced numbers like "10,000+ users", "99.9% uptime", fake avatars/testimonials | Real data; omit if none |

## Type and copy

| Tell | How to spot | Fix | Scan |
|------|-------|------|------|
| One font, one weight throughout | Inter 400 everywhere; headings just bigger | Type scale; headings 600–700, body 400, labels 500; pick a display font if personality needed | manual |
| Clichés | "释放潜能", "一站式", "赋能", "无缝", "Unlock the power", "Supercharge your workflow" | Say what it does, for whom, how much faster; concrete numbers and verbs | `ai-copy` |
| Vague buttons | "Get started", "Learn more" side by side in every section | Name the concrete action: "Create your first label template" | manual |
| Latin typography forced on CJK | Italic, letter-spaced caps, tight line height on Chinese text | No italics for CJK, line height ~1.6, no letter-spacing | manual |

## Platform

| Tell | How to spot | Fix |
|------|-------|------|
| Native app looks like a web page | Web-style top bar and custom buttons on Android; Material style on iOS | Platform components: Material 3 top app bar, navigation bar, FAB; iOS NavigationStack, TabView, SF Symbols |
| Identical on both platforms | iOS and Android share the same custom controls and back behavior | Back, navigation, switches, date pickers follow each platform |
| System materials misused | `.ultraThinMaterial` everywhere in SwiftUI, `blur` everywhere in Compose | Only where the system uses them (overlays, nav bars, bottom bars) |
