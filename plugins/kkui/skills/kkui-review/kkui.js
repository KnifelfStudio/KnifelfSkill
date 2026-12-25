#!/usr/bin/env node
// kkui: KnifelfSkill's static UI scanner. Zero deps, node only. Reads files; never edits or hits the network.
// Scans Web (CSS/HTML/JSX/Vue/Svelte), Android (Compose .kt, XML layouts/resources), iOS (SwiftUI .swift)
// for AI-look patterns and statically detectable defects, graded P0-P3 with file:line. Evidence only; taste is left to kkui-review.
// Rules distilled from ui-ux-pro-max-skill (nextlevelbuilder, MIT) UX rules and anti-patterns; code written from scratch.
'use strict';
const fs = require('fs');
const path = require('path');

// ---------- Colors ----------
// Tailwind CSS v3 default palette (50-950): spots default colors used as brand colors, and computes class-to-class contrast.
const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const TW = {
  slate: 'f8fafc f1f5f9 e2e8f0 cbd5e1 94a3b8 64748b 475569 334155 1e293b 0f172a 020617',
  gray: 'f9fafb f3f4f6 e5e7eb d1d5db 9ca3af 6b7280 4b5563 374151 1f2937 111827 030712',
  zinc: 'fafafa f4f4f5 e4e4e7 d4d4d8 a1a1aa 71717a 52525b 3f3f46 27272a 18181b 09090b',
  neutral: 'fafafa f5f5f5 e5e5e5 d4d4d4 a3a3a3 737373 525252 404040 262626 171717 0a0a0a',
  stone: 'fafaf9 f5f5f4 e7e5e4 d6d3d1 a8a29e 78716c 57534e 44403c 292524 1c1917 0c0a09',
  red: 'fef2f2 fee2e2 fecaca fca5a5 f87171 ef4444 dc2626 b91c1c 991b1b 7f1d1d 450a0a',
  orange: 'fff7ed ffedd5 fed7aa fdba74 fb923c f97316 ea580c c2410c 9a3412 7c2d12 431407',
  amber: 'fffbeb fef3c7 fde68a fcd34d fbbf24 f59e0b d97706 b45309 92400e 78350f 451a03',
  yellow: 'fefce8 fef9c3 fef08a fde047 facc15 eab308 ca8a04 a16207 854d0e 713f12 422006',
  lime: 'f7fee7 ecfccb d9f99d bef264 a3e635 84cc16 65a30d 4d7c0f 3f6212 365314 1a2e05',
  green: 'f0fdf4 dcfce7 bbf7d0 86efac 4ade80 22c55e 16a34a 15803d 166534 14532d 052e16',
  emerald: 'ecfdf5 d1fae5 a7f3d0 6ee7b7 34d399 10b981 059669 047857 065f46 064e3b 022c22',
  teal: 'f0fdfa ccfbf1 99f6e4 5eead4 2dd4bf 14b8a6 0d9488 0f766e 115e59 134e4a 042f2e',
  cyan: 'ecfeff cffafe a5f3fc 67e8f9 22d3ee 06b6d4 0891b2 0e7490 155e75 164e63 083344',
  sky: 'f0f9ff e0f2fe bae6fd 7dd3fc 38bdf8 0ea5e9 0284c7 0369a1 075985 0c4a6e 082f49',
  blue: 'eff6ff dbeafe bfdbfe 93c5fd 60a5fa 3b82f6 2563eb 1d4ed8 1e40af 1e3a8a 172554',
  indigo: 'eef2ff e0e7ff c7d2fe a5b4fc 818cf8 6366f1 4f46e5 4338ca 3730a3 312e81 1e1b4b',
  violet: 'f5f3ff ede9fe ddd6fe c4b5fd a78bfa 8b5cf6 7c3aed 6d28d9 5b21b6 4c1d95 2e1065',
  purple: 'faf5ff f3e8ff e9d5ff d8b4fe c084fc a855f7 9333ea 7e22ce 6b21a8 581c87 3b0764',
  fuchsia: 'fdf4ff fae8ff f5d0fe f0abfc e879f9 d946ef c026d3 a21caf 86198f 701a75 4a044e',
  pink: 'fdf2f8 fce7f3 fbcfe8 f9a8d4 f472b6 ec4899 db2777 be185d 9d174d 831843 500724',
  rose: 'fff1f2 ffe4e6 fecdd3 fda4af fb7185 f43f5e e11d48 be123c 9f1239 881337 4c0519',
};
const twColor = (name) => {
  if (name === 'white') return 'ffffff';
  if (name === 'black') return '000000';
  const m = name.match(/^([a-z]+)-(\d+)$/);
  const row = m && TW[m[1]];
  return row ? row.split(' ')[SHADES.indexOf(m[2])] : undefined;
};
// Android Studio new-project template colors (Compose Color.kt, legacy colors.xml); left unchanged = template look.
const TEMPLATE = {
  d0bcff: 'Purple80', ccc2dc: 'PurpleGrey80', efb8c8: 'Pink80', '6650a4': 'Purple40', '625b71': 'PurpleGrey40', '7d5260': 'Pink40',
  bb86fc: 'purple_200', '6200ee': 'purple_500', '3700b3': 'purple_700', '03dac5': 'teal_200', '018786': 'teal_700',
};

// '#abc' '#aabbcc' '#aabbccdd' (CSS, alpha last), '#AARRGGBB' (Android XML), '0xAARRGGBB' (Kotlin) → 'aabbcc'
function parseColor(s, alphaFirst = false) {
  let h = String(s).trim().toLowerCase().replace(/^(#|0x)/, '');
  if (!/^[0-9a-f]+$/.test(h)) return undefined;
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).replace(/./g, '$&$&');
  else if (h.length === 8) h = alphaFirst ? h.slice(2) : h.slice(0, 6);
  return h.length === 6 ? h : undefined;
}
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const luminance = (h) => {
  const [r, g, b] = rgb(h).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// WCAG contrast ratio, 2 decimals.
function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}
function hsl(h) {
  const [r, g, b] = rgb(h);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue *= 60;
  return [hue < 0 ? hue + 360 : hue, s, l];
}
// Indigo-to-magenta hues (Tailwind indigo/violet/purple/fuchsia), saturated enough, not too dark or light.
const isPurple = (h) => {
  const [hue, s, l] = hsl(h);
  return hue >= 236 && hue <= 320 && s >= 0.3 && l >= 0.2 && l <= 0.85;
};
const PURPLE_NAME = /\b(?:purple|violet|indigo|blueviolet|darkviolet|mediumpurple|mediumslateblue|slateblue|rebeccapurple|fuchsia|magenta|orchid)\b|Color\.Magenta|\.(?:purple|indigo)\b/i;
// Color literals in a text.
function colorsIn(text, lang) {
  const out = [];
  for (const [, pre, c] of text.matchAll(/(#|0[xX])([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z])/g)) {
    // Kotlin/Swift 0xAARRGGBB and Android XML #AARRGGBB put alpha first; CSS #RRGGBBAA puts it last.
    const h = parseColor(c, pre !== '#' || lang === 'xml');
    if (h) out.push(h);
  }
  return out;
}
const hasPurple = (text, lang) => PURPLE_NAME.test(text) || colorsIn(text, lang).some(isPurple);

// ---------- Files ----------
const LANG = {};
for (const [lang, exts] of Object.entries({
  web: 'css scss sass less html htm jsx tsx js ts mjs vue svelte astro', kotlin: 'kt', xml: 'xml', swift: 'swift',
})) for (const e of exts.split(' ')) LANG[`.${e}`] = lang;
const CSSISH = new Set(['.css', '.scss', '.sass', '.less']);
const MARKUP = new Set(['.html', '.htm', '.vue', '.svelte', '.astro', '.jsx', '.tsx']);
// Tests, build scripts and preview data aren't UI; skipped when walking dirs (explicitly named files are still scanned).
const TEST_DIRS = new Set(['test', 'tests', 'androidTest', 'testFixtures', 'testing', '__tests__', '__mocks__', 'e2e', 'build-logic', 'buildSrc', 'fastlane']);
const TEST_FILE = /(?:\.(?:test|spec|stories)\.\w+|Tests?\.(?:kt|swift)|Previews?\.(?:kt|swift))$/;
const SKIP_DIRS = new Set(['node_modules', 'build', 'dist', 'out', 'target', 'vendor', 'Pods', 'DerivedData', 'coverage', '.next', '.nuxt', '.svelte-kit', 'generated']);
const MAX_BYTES = 512 * 1024;
// Files named like theme/palette/tokens may define colors and font sizes.
const THEME_FILE = /(colou?r|theme|palette|token|typography|type|design|style|dimen)/i;
// Trailing // comment (not the :// in URLs).
const TRAILING_COMMENT = /(^|[^:'"`/])\s+\/\/(?!\/).*$/;
const COMMENT = /^\s*(?:\/\/|\/\*|\*(?!\s*[{,])|<!--)/;

const SEV = ['P0', 'P1', 'P2', 'P3'];
const SEV_NAME = { P0: 'critical', P1: 'high', P2: 'medium', P3: 'low' };
const ratioText = (r) => `${r}:1`;
const win = (lines, a, b) => lines.slice(Math.max(0, a), Math.max(0, b) + 1).join('\n');
const num = (s) => parseFloat(s);

// ---------- Rules ----------
// Line rule: line(text, i, lines, f) returns true, false, or { sev, msg } overriding the defaults.
// File rule: file(f) returns [{ line, sev?, msg? }]. f = { path, lang, ext, lines, text, theme, layout }.
const RULES = [
  // ---- AI look ----
  {
    id: 'ai-purple-gradient', sev: 'P1', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: 'Purple/indigo gradient, the most typical AI-generated UI tell. Use a solid brand color or a same-hue light/dark ramp',
    line(t, i, L, f) {
      if (f.lang === 'web') {
        if (/\b(?:bg-gradient-to|bg-linear-to|bg-radial|bg-conic|bg-linear-\d)/.test(t) && /\b(?:from|via|to)-(?:purple|violet|indigo|fuchsia)-\d{2,3}\b/.test(win(L, i, i + 1))) return true;
        return /(?:linear|radial|conic)-gradient\(/.test(t) && hasPurple(t.replace(/^[^(]*gradient\(/, ''), 'web');
      }
      if (f.lang === 'kotlin') return /Brush\.\w*Gradient\(/.test(t) && hasPurple(win(L, i, i + 3), 'kotlin');
      if (f.lang === 'swift') return /(?:Linear|Radial|Angular|Elliptical|Mesh)Gradient\(|\.(?:linear|radial|angular)Gradient\(/.test(t) && hasPurple(win(L, i, i + 3), 'swift');
      return /<gradient\b/.test(t) && hasPurple(win(L, i, i + 5), 'xml');
    },
  },
  {
    id: 'ai-template-palette', sev: 'P1', langs: ['kotlin', 'xml'],
    msg: 'Android Studio new-project template palette still in use; the UI reads as a template. Replace with a brand-derived palette',
    line(t, _i, _L, f) {
      const hit = colorsIn(t, f.lang).find((h) => TEMPLATE[h]);
      return hit ? { msg: `Template color ${TEMPLATE[hit]} (#${hit.toUpperCase()}) still in use; the UI reads as the Android Studio template. Replace with a brand-derived palette` } : false;
    },
  },
  {
    id: 'ai-purple-primary', sev: 'P2', langs: ['web', 'kotlin', 'swift', 'xml'], max: 1,
    msg: 'Primary/brand color is purple or indigo, the default for AI-generated UIs. Confirm it is the brand\'s choice; if not, pick a new primary via kkui-style',
    line(t, _i, _L, f) {
      const def = t.match(/(?:--|\b)(?:color-?)?(?:primary|brand|accent)[\w-]*["']?\s*[:=]\s*(.*)$/i)
        || t.match(/<color\s+name="[^"]*(?:primary|brand|accent)[^"]*"\s*>([^<]*)/i)
        || t.match(/static\s+(?:let|var)\s+(?:primary|brand|accent)\w*\s*(?::\s*\w+)?\s*=\s*(.*)$/i);
      if (!def) return false;
      const v = def[1];
      return /^\s*(?:Purple|Violet|Indigo)\w*\b/.test(v) || colorsIn(v, f.lang).some(isPurple) || /\.(?:purple|indigo)\b/.test(v);
    },
  },
  {
    id: 'ai-purple-usage', sev: 'P2', langs: ['web'],
    msg: 'Tailwind default indigo/purple used as the main accent (buttons, tags, emphasis). Use the project\'s own primary token',
    line: (t) => /(?:^|[\s"'`])(?:bg|text|border|ring)-(?:indigo|violet|purple)-(?:500|600|700)\b/.test(t),
  },
  {
    id: 'ai-gradient-text', sev: 'P2', langs: ['web', 'kotlin', 'swift'],
    msg: 'Gradient text, an AI-page headline cliché that often hurts contrast. Use solid headings; build hierarchy with size and weight',
    line(t, _i, _L, f) {
      if (f.lang === 'web') return (/\bbg-clip-text\b/.test(t) && /\btext-transparent\b/.test(t)) || /(?:-webkit-)?background-clip:\s*text/.test(t);
      if (f.lang === 'kotlin') return /TextStyle\([^)]*\bbrush\s*=/.test(t) || /\bstyle\s*=.*\bbrush\s*=/.test(t);
      return /\.foregroundStyle\(\s*(?:\.?(?:linear|radial|angular)Gradient|LinearGradient|RadialGradient|AngularGradient)/.test(t);
    },
  },
  {
    id: 'ai-emoji-icon', sev: 'P1', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: 'Emoji used as icons: inconsistent across platforms, can\'t follow the theme, read aloud by screen readers. Use vector icons from the project\'s icon set (emoji in user content is fine)',
    // UI code only: Compose files, SwiftUI views, web files with markup, XML resources and layouts.
    // Only chars rendered as emoji by default (or with FE0F); text symbols like ☆ ✓ ⚠︎ don't count.
    line: (t, _i, _L, f) => f.ui && /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u.test(t),
  },
  {
    id: 'ai-sparkles', sev: 'P3', langs: ['web', 'kotlin', 'swift'],
    msg: '✨ sparkles as the "AI feature" marker is a cliché. Prefer an icon or label that names the actual action',
    line: (t) => /\bSparkles(?:Icon)?\b|systemName:\s*"sparkles?"|\bAutoAwesome\b/.test(t),
  },
  {
    id: 'ai-glow-shadow', sev: 'P2', langs: ['web', 'kotlin', 'swift'],
    msg: 'Colored glow shadow (zero offset, big blur, purple/blue), AI-look decoration. Use neutral shadows for elevation, not glow',
    line(t, _i, _L, f) {
      if (f.lang === 'web') return /(?:^|[\s"'`])shadow-(?:purple|violet|indigo|fuchsia|pink|blue|cyan|sky)-\d{2,3}(?:\/\d+)?\b|\b(?:drop-)?shadow-\[0_0_|box-shadow:\s*0\s+0\s+\d{2,}px/.test(t);
      if (f.lang === 'swift') return /\.shadow\(\s*color:\s*\.(?:purple|indigo|blue|pink|cyan)\b/.test(t) || (/\.shadow\(\s*color:/.test(t) && hasPurple(t, 'swift'));
      return /(?:spot|ambient)Color\s*=/.test(t) && hasPurple(t, 'kotlin');
    },
  },
  {
    id: 'ai-glass-everywhere', sev: 'P2', langs: ['web', 'kotlin', 'swift'],
    msg: 'Glassmorphism/blur everywhere (3+ in one file)',
    file(f) {
      const re = { web: /backdrop-blur|backdrop-filter:\s*blur/, kotlin: /Modifier\.blur\(|\.blur\(\s*\d|haze(?:Child|Effect)\b/, swift: /\.(?:ultraThin|thin|regular|thick|ultraThick)Material\b/ }[f.lang];
      const hits = f.lines.map((t, i) => (re.test(t) && !COMMENT.test(t) ? i : -1)).filter((i) => i >= 0);
      return hits.length >= 3 ? [{ line: hits[0], msg: `${hits.length} glass/blur uses in one file. Reserve glass for overlays and nav bars that must show what's beneath; as card decoration it is AI look and costs performance` }] : [];
    },
  },
  {
    id: 'ai-blob-background', sev: 'P2', langs: ['web'],
    msg: 'Decorative blurred blobs/aurora background, standard on AI landing pages. Remove, or use visuals tied to the product',
    line: (t) => (/\brounded-full\b/.test(t) && /\bblur-(?:2xl|3xl|\[\d{2,}px\])/.test(t)) || /@keyframes\s+(?:blob|aurora|float|glow|gradient)\w*/i.test(t),
  },
  {
    id: 'ai-copy', sev: 'P2', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: 'Empty marketing clichés (AI copy). Say concretely what the product does, for whom, with numbers',
    line: (t) => /\b(?:unlock(?:ing)? the (?:full )?(?:power|potential)|supercharge|seamless(?:ly)?|elevate your|revolutioni[sz]e|effortless(?:ly)?|next[- ]generation|cutting[- ]edge|game[- ]chang|in today's (?:fast|digital)|empower(?:s|ing)? (?:you|your|teams)|transform (?:the way|your)|lightning[- ]fast|unleash)\b/i.test(t)
      || /赋能|一站式|全方位|极致体验|释放.{0,4}潜能|开启.{0,6}新篇章|颠覆|重新定义|无缝|助力.{0,6}腾飞|引领未来|智启/.test(t),
  },
  {
    id: 'ai-hover-lift', sev: 'P3', langs: ['web'],
    msg: 'Card hover scale/lift, the AI-template default. Give hover feedback via color or border, only on clickable elements',
    line: (t) => /\bhover:(?:scale-1(?:0[2-9]|10)|-translate-y-\d)/.test(t),
  },
  // ---- Statically detectable defects ----
  {
    id: 'contrast', sev: 'P0', langs: ['web'],
    msg: 'Text/background contrast below 4.5:1 (same CSS rule block, or same-line Tailwind classes)',
    file(f) {
      const out = [];
      const report = (line, fg, bg, how) => {
        const r = contrast(fg, bg);
        if (r < 4.5) out.push({ line, msg: `${how}text contrast ${ratioText(r)}, below 4.5:1${r >= 3 ? ' (3:1 is OK only for large text: 24px+, or 18.66px+ bold)' : ''}` });
      };
      if (CSSISH.has(f.ext) || f.ext === '.html' || f.ext === '.vue' || f.ext === '.svelte') {
        for (const m of f.text.matchAll(/\{([^{}]*)\}/g)) {
          const body = m[1];
          const fg = body.match(/(?:^|[;\s])color:\s*(#[0-9a-fA-F]{3,8})\b/);
          const bg = body.match(/background(?:-color)?:\s*(#[0-9a-fA-F]{3,8})\b/);
          if (!fg || !bg) continue;
          const at = f.text.slice(0, m.index + m[0].indexOf(fg[0])).split('\n').length - 1;
          report(at, parseColor(fg[1]), parseColor(bg[1]), '');
        }
      }
      f.lines.forEach((t, i) => {
        if (COMMENT.test(t)) return;
        const fg = t.match(/(?:^|[\s"'`])text-((?:[a-z]+-\d{2,3})|white|black)(?![\w/-])/);
        const bg = t.match(/(?:^|[\s"'`])bg-((?:[a-z]+-\d{2,3})|white|black)(?![\w/-])/);
        if (fg && bg && twColor(fg[1]) && twColor(bg[1])) report(i, twColor(fg[1]), twColor(bg[1]), `text-${fg[1]} on bg-${bg[1]}: `);
      });
      return out;
    },
  },
  {
    id: 'low-contrast-text', sev: 'P1', langs: ['web', 'kotlin'],
    msg: 'Light gray body text (text-gray-400, Color.Gray, etc.), below 4.5:1 on white',
    file(f) {
      if (f.lang === 'kotlin') {
        return f.lines.flatMap((t, i) => {
          const m = !COMMENT.test(t) && t.match(/\bcolor\s*=\s*Color\.(Gray|LightGray)\b/);
          return m ? [{ line: i, msg: `Text uses Color.${m[1]}, only ${ratioText(contrast(m[1] === 'Gray' ? '888888' : 'cccccc', 'ffffff'))} on white. Use a theme role color such as onSurfaceVariant` }] : [];
        });
      }
      // With a dark background in the file, white can't be assumed; skip.
      if (/(?:^|[\s"'`])(?:bg-(?:gray|slate|zinc|neutral|stone)-(?:800|900|950)|bg-black)\b/m.test(f.text)) return [];
      return f.lines.flatMap((t, i) => {
        const m = !COMMENT.test(t) && !/(?:^|[\s"'`])bg-/.test(t) && t.match(/(?:^|[\s"'`])text-((?:gray|slate|zinc|neutral|stone)-(?:300|400))(?![\w/-])/);
        return m ? [{ line: i, msg: `text-${m[1]} as body text: ${ratioText(contrast(twColor(m[1]), 'ffffff'))} on white, below 4.5:1. Use at least 500 for secondary text` }] : [];
      });
    },
  },
  {
    id: 'hardcoded-color', sev: 'P2', langs: ['kotlin', 'swift', 'xml'],
    msg: 'Hard-coded color in a component; breaks dark mode and theming. Move it into the theme and use semantic roles (primary, surface, onSurface…)',
    line(t, _i, _L, f) {
      if (f.theme) return false;
      if (f.lang === 'kotlin') return /\bColor\(0x[0-9a-fA-F]{8}\)/.test(t);
      if (f.lang === 'swift') return /\bColor\(\s*(?:red:|hex:|#colorLiteral)|\bUIColor\(\s*red:/.test(t);
      return f.layout && /android:(?:textColor|background|tint|backgroundTint)="#/.test(t);
    },
  },
  {
    id: 'hardcoded-font-size', sev: 'P2', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: 'Hard-coded font size bypasses the type system and system font scaling; too small → P1',
    line(t, _i, _L, f) {
      let m;
      if (f.lang === 'kotlin' && !f.theme && (m = t.match(/\bfontSize\s*=\s*(\d+(?:\.\d+)?)\.sp\b/))) {
        return num(m[1]) < 11 ? { sev: 'P1', msg: `Font size ${m[1]}sp too small (body ≥ 14sp; Material's smallest style is 11sp)` } : { msg: 'Hard-coded fontSize bypasses MaterialTheme.typography. Use type roles (bodyLarge, titleMedium…)' };
      }
      if (f.lang === 'swift' && (m = t.match(/\.font\(\s*\.system\(\s*size:\s*(\d+(?:\.\d+)?)/))) {
        return num(m[1]) < 11 ? { sev: 'P1', msg: `Font size ${m[1]}pt too small and ignores Dynamic Type` } : { msg: 'Fixed font size ignores Dynamic Type. Use text styles like .body, .headline; for custom fonts use relativeTo:' };
      }
      if (f.lang === 'web' && ((m = t.match(/font-size:\s*(\d+(?:\.\d+)?)px/)) || (m = t.match(/\btext-\[(\d+(?:\.\d+)?)px\]/))) && num(m[1]) < 12) {
        return { sev: 'P1', msg: `Font size ${m[1]}px too small (body 16px+, min 12px)` };
      }
      if (f.lang === 'xml' && (m = t.match(/android:textSize="(\d+(?:\.\d+)?)(sp|dp|px|dip)"/))) {
        if (m[2] !== 'sp') return { sev: 'P1', msg: `Font size in ${m[2]} ignores system font scaling. Use sp` };
        if (num(m[1]) < 11) return { sev: 'P1', msg: `Font size ${m[1]}sp too small (Material's smallest style is 11sp)` };
      }
      return false;
    },
  },
  {
    id: 'touch-target', sev: 'P1', langs: ['kotlin', 'swift', 'xml'],
    msg: 'Touch target below 48dp (Android) / 44pt (iOS; P2 from 28pt, Apple\'s minimum)',
    line(t, i, L, f) {
      let m;
      if (f.lang === 'kotlin' && (m = t.match(/\.size\(\s*(\d+)\.dp\s*\)/)) && num(m[1]) < 48 && (/clickable|onClick/.test(t) || /IconButton\(|\.clickable|\.toggleable|\.selectable/.test(win(L, i - 3, i)))) {
        return { msg: `Clickable element is only ${m[1]}dp; Android minimum touch target is 48dp. Shrink the icon, not the button, or use minimumInteractiveComponentSize()` };
      }
      if (f.lang === 'swift' && (m = t.match(/\.frame\(\s*width:\s*(\d+)\s*,\s*height:\s*(\d+)/)) && Math.min(num(m[1]), num(m[2])) < 44 && /Button\s*[({]|\.onTapGesture/.test(win(L, i - 4, i)) && !/contentShape/.test(win(L, i, i + 3))) {
        const sev = Math.min(num(m[1]), num(m[2])) < 28 ? 'P1' : 'P2';
        return { sev, msg: `Touch target ${m[1]}×${m[2]}; Apple's default is 44×44pt, its minimum 28×28. Add padding plus .contentShape(Rectangle()); don't just shrink the icon` };
      }
      return false;
    },
    file(f) {
      if (f.lang !== 'xml') return [];
      return xmlElements(f).flatMap(({ tag, text, line }) => {
        const clickable = /(?:^|\.)(?:Button|ImageButton|MaterialButton|CheckBox|RadioButton|Switch|SwitchCompat|SwitchMaterial|Chip)$/.test(tag) || /android:(?:clickable="true"|onClick=)/.test(text);
        if (!clickable) return [];
        const dims = [...text.matchAll(/android:(?:layout_width|layout_height|minWidth|minHeight)="(\d+)dp"/g)].map((m) => num(m[1]));
        const small = dims.filter((d) => d < 48);
        return small.length && !/minHeight="(?:4[89]|[5-9]\d|\d{3,})dp"/.test(text) ? [{ line, msg: `${tag} is only ${Math.min(...small)}dp; minimum touch target is 48dp` }] : [];
      });
    },
  },
  {
    id: 'missing-label', sev: 'P0', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: 'Icon-only button has no accessible text',
    line(t, i, L, f) {
      if (f.lang === 'kotlin') {
        return /contentDescription\s*=\s*null/.test(t) && /IconButton\(/.test(win(L, i - 4, i)) && !/semantics|contentDescription\s*=\s*"/.test(win(L, i - 4, i))
          ? { msg: 'IconButton has contentDescription = null; screen reader users can\'t tell what it does. Describe the action, e.g. "Delete"' } : false;
      }
      if (f.lang === 'swift') {
        return /Button\s*(?:\(\s*action:[^)]*\))?\s*\{\s*$/.test(t) && /^\s*Image\(systemName:/.test(L[i + 1] || '') && !/accessibilityLabel|Label\(|Text\(/.test(win(L, i, blockEnd(L, i)))
          ? { sev: 'P1', msg: 'Icon-only button lacks accessibilityLabel; VoiceOver can only read the SF Symbol name. Use Button("Delete", systemImage:) or add .accessibilityLabel' } : false;
      }
      if (f.lang === 'web') {
        return /<button\b(?![^>]*\b(?:aria-label|aria-labelledby|title)=)[^>]*>\s*<(?:svg|[A-Z]\w*)\b[^>]*?(?:\/>|>[\s\S]*?<\/svg>)\s*<\/button>/.test(t)
          ? { msg: 'Icon-only button has no aria-label; screen readers can\'t say what it does' } : false;
      }
      return false;
    },
    file(f) {
      if (f.lang !== 'xml') return [];
      return xmlElements(f).flatMap(({ tag, text, line }) => {
        const need = /(?:^|\.)ImageButton$/.test(tag) || (/(?:^|\.)(?:ImageView|AppCompatImageView|ShapeableImageView)$/.test(tag) && /android:(?:clickable="true"|onClick=)/.test(text));
        return need && !/android:contentDescription=|importantForAccessibility="no"/.test(text) ? [{ line, msg: `${tag} is clickable but has no contentDescription; screen readers can't say what it does` }] : [];
      });
    },
  },
  {
    id: 'zoom-disabled', sev: 'P0', langs: ['web'],
    msg: 'Page zoom disabled; low-vision users can\'t zoom. Remove user-scalable=no and maximum-scale=1',
    line: (t) => /user-scalable\s*=\s*(?:no|0)\b|maximum-scale\s*=\s*1(?:\.0)?(?![\d.])/.test(t),
  },
  {
    id: 'focus-removed', sev: 'P1', langs: ['web'],
    msg: 'Focus outline removed with no visible replacement; keyboard users can\'t see focus. Add a clear :focus-visible ring',
    // Stylesheets: report only :focus rules that remove outline with no other focus style in the block and no :focus-visible in the file.
    // Other files: Tailwind classes removing outline on a line without ring/focus-visible.
    file(f) {
      if (CSSISH.has(f.ext)) {
        if (/focus-visible/.test(f.text)) return [];
        const out = [];
        for (const m of f.text.matchAll(/([^{};]*)\{([^{}]*)\}/g)) {
          if (!/:focus(?![-\w])/.test(m[1]) || !/outline:\s*(?:none|0)\b/.test(m[2]) || /box-shadow|border|outline-(?:color|offset|width)|background/.test(m[2])) continue;
          out.push({ line: f.text.slice(0, m.index + m[0].indexOf('{')).split('\n').length - 1 });
        }
        return out;
      }
      return f.lines.flatMap((t, i) => (!COMMENT.test(t) && /(?:^|[\s"'`])(?:focus:)?outline-none\b|outline:\s*(?:none|0)\b/.test(t) && !/focus-visible|ring|box-shadow|border/.test(t) ? [{ line: i }] : []));
    },
  },
  {
    id: 'reduced-motion', sev: 'P2', langs: ['web', 'swift'],
    msg: 'Looping animation without reduced-motion handling',
    file(f) {
      // Only infinite decorative animations; loading spinners are essential motion, not reported.
      const anim = f.lang === 'web' ? (CSSISH.has(f.ext) || MARKUP.has(f.ext) ? /animation(?:-iteration-count)?:(?![^;]*(?:spin|load|rotat))[^;]*infinite/ : null) : /\.repeatForever\(/;
      const guard = f.lang === 'web' ? /prefers-reduced-motion/ : /accessibilityReduceMotion|reduceMotion/;
      if (!anim || guard.test(f.text)) return [];
      const at = f.lines.findIndex((t) => anim.test(t));
      return at >= 0 ? [{ line: at, msg: f.lang === 'web' ? 'Infinite animation ignores prefers-reduced-motion; motion-sensitive users can\'t turn it off' : 'Infinite animation ignores accessibilityReduceMotion' }] : [];
    },
  },
];

// From the { on line i to its matching }, plus following modifier lines (starting with .); returns the last line index.
function blockEnd(L, i) {
  let depth = 0;
  let j = i;
  for (; j < L.length; j++) {
    for (const ch of L[j]) depth += ch === '{' ? 1 : ch === '}' ? -1 : 0;
    if (depth <= 0 && j > i) break;
  }
  while (j + 1 < L.length && /^\s*\./.test(L[j + 1])) j++;
  return j;
}

// Android XML: extract each element (may span lines).
function xmlElements(f) {
  const out = [];
  for (const m of f.text.matchAll(/<([A-Za-z][\w.]*)\b[^>]*>/g)) {
    out.push({ tag: m[1], text: m[0], line: f.text.slice(0, m.index).split('\n').length - 1 });
  }
  return out;
}

// ---------- Scan ----------
const MAX_PER_FILE = 3;
function scanText(text, file) {
  const ext = path.extname(file).toLowerCase();
  const lang = LANG[ext];
  if (!lang) return [];
  const lines = text.split('\n');
  const base = path.basename(file, ext);
  const ui = lang === 'xml' || (lang === 'kotlin' && /@Composable/.test(text)) || (lang === 'swift' && /:\s*(?:some\s+)?View\b/.test(text))
    || (lang === 'web' && (MARKUP.has(ext) || /<\/?[A-Za-z][\w.]*[\s>/]/.test(text) && /\.(?:jsx|tsx)$/.test(ext)));
  const f = { path: file, lang, ext, lines, text, ui, theme: THEME_FILE.test(base), layout: /[\\/]res[\\/]layout[^\\/]*[\\/]/.test(file) || /[\\/]layout[\\/]/.test(file) };
  const found = [];
  for (const rule of RULES) {
    if (!rule.langs.includes(lang)) continue;
    const hits = [];
    if (rule.line) {
      lines.forEach((t, i) => {
        if (t.length > 3000 || COMMENT.test(t) || /\bk[ks]ui-ignore/.test(t) || /\bk[ks]ui-ignore/.test(lines[i - 1] || '')) return;
        const r = rule.line(t.replace(TRAILING_COMMENT, '$1'), i, lines, f);
        if (r) hits.push({ line: i, ...(typeof r === 'object' ? r : {}) });
      });
    }
    if (rule.file) for (const h of rule.file(f)) if (!/\bk[ks]ui-ignore/.test(lines[h.line] || '')) hits.push(h);
    hits.sort((a, b) => a.line - b.line);
    hits.forEach((h, n) => {
      const max = rule.max || MAX_PER_FILE;
      if (n >= max) return;
      found.push({
        file, line: h.line + 1, id: rule.id, sev: h.sev || rule.sev, msg: h.msg || rule.msg,
        code: (lines[h.line] || '').trim().slice(0, 100), more: n === max - 1 ? hits.length - max : 0,
      });
    });
  }
  return found.sort((a, b) => a.line - b.line || SEV.indexOf(a.sev) - SEV.indexOf(b.sev));
}

function walk(p, out, top = true) {
  let st;
  try { st = fs.statSync(p); } catch { return out; }
  if (st.isDirectory()) {
    for (const e of fs.readdirSync(p)) {
      if (e.startsWith('.') || SKIP_DIRS.has(e) || TEST_DIRS.has(e) || /Tests$/.test(e)) continue;
      walk(path.join(p, e), out, false);
    }
  } else if (LANG[path.extname(p).toLowerCase()] && st.size <= MAX_BYTES && !/\.min\.\w+$|\.d\.ts$/.test(p) && (top || !TEST_FILE.test(p))) out.push(p);
  return out;
}

function scan(paths) {
  const files = paths.flatMap((p) => walk(p, []));
  return { files: files.length, findings: files.flatMap((file) => scanText(fs.readFileSync(file, 'utf8'), file)) };
}

function format({ files, findings }, cwd = process.cwd()) {
  const count = Object.fromEntries(SEV.map((s) => [s, findings.filter((x) => x.sev === s).length]));
  const head = `kkui scan: ${files} files, ${findings.length} findings (${SEV.map((s) => `${s} ${SEV_NAME[s]} ${count[s]}`).join(' · ')})`;
  const lines = [head];
  let cur;
  for (const x of findings) {
    const r = path.relative(cwd, path.resolve(x.file));
    const rel = !r || r.startsWith('..') ? x.file : r;
    if (rel !== cur) { lines.push('', rel); cur = rel; }
    lines.push(`  ${String(x.line).padStart(4)}  ${x.sev} ${x.id}  ${x.msg}`, `        │ ${x.code}`);
    if (x.more > 0) lines.push(`        (${x.more} more for this rule in this file)`);
  }
  if (!findings.length) lines.push('', 'No statically detectable issues. That doesn\'t mean the UI is fine; review taste and layout manually per kkui-review.');
  return lines.join('\n');
}

function main(argv) {
  const args = argv.slice(2);
  const flag = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
  const bool = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
  const cmd = args.shift() || 'help';
  if (cmd === 'contrast') {
    const [a, b] = args.map((c) => parseColor(c, /^0x/i.test(c)) || twColor(c));
    if (!a || !b) { console.error('Usage: kkui contrast <color1> <color2>; colors as #RRGGBB, 0xAARRGGBB or a Tailwind name (slate-500)'); return 2; }
    const r = contrast(a, b);
    console.log(`Contrast ${ratioText(r)}: body ${r >= 4.5 ? 'pass' : 'fail'} (4.5:1), large text/icons ${r >= 3 ? 'pass' : 'fail'} (3:1), AAA ${r >= 7 ? 'pass' : 'fail'} (7:1)`);
    return 0;
  }
  if (cmd === 'rules') {
    for (const r of RULES) console.log(`${r.sev} ${r.id.padEnd(22)} ${r.langs.join('/')}  ${r.msg || ''}`);
    return 0;
  }
  if (cmd === 'scan') {
    const json = bool('--json');
    const min = (flag('--min') || 'P3').toUpperCase();
    const failOn = (flag('--fail-on') || '').toUpperCase();
    const res = scan(args.length ? args : ['.']);
    res.findings = res.findings.filter((x) => SEV.indexOf(x.sev) <= SEV.indexOf(min));
    console.log(json ? JSON.stringify(res, null, 2) : format(res));
    return failOn && res.findings.some((x) => SEV.indexOf(x.sev) <= SEV.indexOf(failOn)) ? 1 : 0;
  }
  console.log(`kkui: static UI scan (AI look + statically detectable defects)
  scan [paths...] [--min P2] [--fail-on P1] [--json]  scan dirs or files (default: current dir)
  contrast <color1> <color2>                          WCAG contrast ratio
  rules                                               list all rules
To silence a line: put a kkui-ignore comment on it or the line above.`);
  return 0;
}

module.exports = { scanText, contrast, parseColor, isPurple, twColor, RULES };
if (require.main === module) process.exitCode = main(process.argv);
