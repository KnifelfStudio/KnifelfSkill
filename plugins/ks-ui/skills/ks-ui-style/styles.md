# Style table

## By product category

Color direction gives only hue and mood; derive exact values from the brand per SKILL.md section 3. "Avoid" includes the original's anti-pattern entries.

| Category | Main style | Color direction | Type direction | Avoid |
|------|-----------|---------|---------|------|
| General SaaS, B2B tools | Swiss minimal + flat | Mostly neutral, one trustworthy primary, accent only for primary action | Professional, clear hierarchy | Template landing page, excess animation, dark by default |
| Dashboards, analytics | Dense dashboard | Neutral gray bg, colorblind-safe categorical set for data, cool→warm for values | Functional, tabular numerals | Decoration, gradients, no filters |
| Developer tools, IDEs | Dark-first + minimal | Dark gray bg, syntax colors, one focus color | Monospace paired with sans | Light-only, effects that slow things down |
| AI assistants, chat | Minimal + conversational | Neutral bg, brand color as sole accent; user/assistant bubbles differ by lightness | Clear, readable, good long-text layout | Default indigo/violet, purple-pink gradients, ✨ everywhere, no response feedback |
| Finance, banking, crypto | Swiss minimal + accessibility-first | Navy, dark green or brand, sparse gold accents | Professional, trustworthy, tabular numerals | Playful style, unclear fees, AI purple-pink gradients |
| Healthcare | Accessibility-first + soft | Calm blue-green, high contrast | Large type (16px+), readable | Neon, heavy motion, AI purple-pink gradients |
| Government, public services, legal | Accessibility-first + minimal | Dignified blue or brand, high contrast | Clear, large type | Decoration, low contrast, motion, AI purple-pink gradients |
| E-commerce | Color blocks + clear hierarchy | Brand primary, success green, restrained promo color | Attractive but clear | Walls of text, flat without hierarchy |
| Luxury, premium brands | Minimal whitespace, editorial | Black/white plus one brand or metallic color | Elegant serif headings | Cheap effects, fast animation, loud color blocks |
| Content, news, blogs | Editorial grid | High-contrast black/white plus brand | Serif body or quality sans, long-form layout | Clutter, slow loading |
| Notes, writing, mail, calendar | Flat + minimal | Clean white or off-white, few functional colors (priority, category) | Clear, efficient | Complex shadows, 3D, decoration |
| Social, communities | Color blocks + motion | Vivid brand color; user content (images) is the star | Modern, bolder | Heavy skeuomorphism, ignoring accessibility |
| Music, video, entertainment | Dark + color blocks | Dark gray bg, accent from cover art or brand | Modern, bold | Hard-to-use player, clutter |
| Fitness, sports | Color blocks + dark | Energetic orange-red or brand | Bold, powerful | Static and dull |
| Food, delivery | Color blocks + motion | Warm (orange, red, brown) plus map accent | Appetizing, clear | Low-quality images, drab palette |
| Education, kids | Claymorphism + micro-interactions | Bright primaries; soft safe colors for kids' products | Friendly, rounded | Dark by default, jargon |
| Travel, real estate | Big imagery + minimal | Destination/listing photos are the star, brand accents | Evocative | Generic stock photos, complex booking flows |
| Smart home, IoT | Dark + status colors | Dark bg, clearly distinct status colors (on, off, alert) | Functional | Slow updates, status by color only |
| Portfolio, personal sites | Editorial or motion-driven | Personal brand color, can be bold | Expressive | Corporate templates, cookie-cutter layouts |

## Style notes

High "AI-look risk" styles aren't banned but most easily look templated; use only with a clear reason, and with restraint.

| Style | Traits | Fits | Not for | AI-look risk |
|------|------|------|-------|----------|
| Swiss minimal | Grid, whitespace, clear type hierarchy, almost no decoration | Enterprise apps, dashboards, docs | Entertainment/kids products needing liveliness | Low |
| Flat | Solid color blocks, no/minimal shadow, simple icons | Most apps, cross-platform | Luxury needing premium feel | Low |
| Editorial grid | Asymmetric grid, big images, serif headings, pull quotes | Content, media, portfolios | App UIs, dashboards | Low |
| Accessibility-first | High contrast, large type, clear focus and labels | Government, healthcare, finance, education | None | Low |
| Dense dashboard | Tight spacing, tables, small charts, tabular numerals | Analytics, ops, admin | Consumer landing pages | Low |
| Dark-first | Dark gray bg, desaturated accents, surfaces layered by lightness | Dev tools, media, night use | Tools defaulted on everyone | Medium (drifts to neon) |
| Color blocks | Large brand-color blocks, strong contrast, bold type | Social, e-commerce, young brands | Serious finance and healthcare | Medium |
| Neubrutalism | Thick black outlines, hard shadows, saturated solids | Creative tools, young brands | Finance, healthcare, government | Medium |
| Bento grid | Grid of mixed-size cards | Product highlights, personal pages | Long flows and forms | Medium (drifts to equal-size cards) |
| Claymorphism | Rounded, soft inner/outer shadows, candy colors | Kids, education, casual consumer apps | Pro tools, data-dense UIs | Medium |
| Neumorphism | Raised/inset shapes on same-color bg | Very few hardware-control UIs | Most UIs (poor contrast and accessibility) | Medium |
| Glassmorphism | Translucency, backdrop blur, thin bright edge | Overlays, nav bars, system-level UI | Cards and body areas, low-end devices | High |
| Aurora / gradient mesh | Large flowing gradients, light blobs | Small areas of brand campaign pages | App UIs, dashboards, body backgrounds | High |
| "AI-native" UI | Chat flow, typing indicator, streaming output | Interaction pattern for chat products | Forms and data UIs | High (the original's paired indigo/violet primary is classic AI look; borrow the interaction pattern, not the palette) |
| Platform-native | Material 3 or Apple HIG components and semantic colors | Native Android, iOS apps | Brand pages that must be identical on both platforms | Low |
