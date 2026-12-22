#!/usr/bin/env node
// ksui：KnifelfSkill 的界面静态扫描，零依赖，只要 node。只读文件，不改代码、不联网。
// 扫 Web（CSS/HTML/JSX/Vue/Svelte）、Android（Compose 的 .kt 和 XML 布局/资源）、iOS（SwiftUI 的 .swift），
// 找"AI 味"套路和能静态判定的硬伤，按 P0～P3 分级给出"文件:行"。它只提供证据，审美判断交给 ks-ui-review 的人工审查。
// 规则提炼自 ui-ux-pro-max-skill（nextlevelbuilder，MIT）的 UX 规则与反模式，代码为重新编写。
'use strict';
const fs = require('fs');
const path = require('path');

// ---------- 颜色 ----------
// Tailwind CSS v3 默认色板（50～950），用来认出"直接拿默认色当品牌色"和算类名之间的对比度。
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
// Android Studio 新建项目模板自带的配色（Compose 的 Color.kt 和旧版 colors.xml），没换就是"模板味"。
const TEMPLATE = {
  d0bcff: 'Purple80', ccc2dc: 'PurpleGrey80', efb8c8: 'Pink80', '6650a4': 'Purple40', '625b71': 'PurpleGrey40', '7d5260': 'Pink40',
  bb86fc: 'purple_200', '6200ee': 'purple_500', '3700b3': 'purple_700', '03dac5': 'teal_200', '018786': 'teal_700',
};

// '#abc' '#aabbcc' '#aabbccdd'（CSS，透明度在后）、'#AARRGGBB'（Android XML）、'0xAARRGGBB'（Kotlin）→ 'aabbcc'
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
// WCAG 对比度，保留两位小数。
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
// 靛蓝到紫红一段（Tailwind 的 indigo/violet/purple/fuchsia 都落在这里），饱和度够、不太暗也不太亮。
const isPurple = (h) => {
  const [hue, s, l] = hsl(h);
  return hue >= 236 && hue <= 320 && s >= 0.3 && l >= 0.2 && l <= 0.85;
};
const PURPLE_NAME = /\b(?:purple|violet|indigo|blueviolet|darkviolet|mediumpurple|mediumslateblue|slateblue|rebeccapurple|fuchsia|magenta|orchid)\b|Color\.Magenta|\.(?:purple|indigo)\b/i;
// 一段文字里的颜色字面量。
function colorsIn(text, lang) {
  const out = [];
  for (const [, pre, c] of text.matchAll(/(#|0[xX])([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z])/g)) {
    // Kotlin/Swift 的 0xAARRGGBB 和 Android XML 的 #AARRGGBB 透明度在前，CSS 的 #RRGGBBAA 在后。
    const h = parseColor(c, pre !== '#' || lang === 'xml');
    if (h) out.push(h);
  }
  return out;
}
const hasPurple = (text, lang) => PURPLE_NAME.test(text) || colorsIn(text, lang).some(isPurple);

// ---------- 文件 ----------
const LANG = {};
for (const [lang, exts] of Object.entries({
  web: 'css scss sass less html htm jsx tsx js ts mjs vue svelte astro', kotlin: 'kt', xml: 'xml', swift: 'swift',
})) for (const e of exts.split(' ')) LANG[`.${e}`] = lang;
const CSSISH = new Set(['.css', '.scss', '.sass', '.less']);
const MARKUP = new Set(['.html', '.htm', '.vue', '.svelte', '.astro', '.jsx', '.tsx']);
// 测试、构建脚本和预览数据不是界面，目录扫描时跳过（直接点名的文件照扫）。
const TEST_DIRS = new Set(['test', 'tests', 'androidTest', 'testFixtures', 'testing', '__tests__', '__mocks__', 'e2e', 'build-logic', 'buildSrc', 'fastlane']);
const TEST_FILE = /(?:\.(?:test|spec|stories)\.\w+|Tests?\.(?:kt|swift)|Previews?\.(?:kt|swift))$/;
const SKIP_DIRS = new Set(['node_modules', 'build', 'dist', 'out', 'target', 'vendor', 'Pods', 'DerivedData', 'coverage', '.next', '.nuxt', '.svelte-kit', 'generated']);
const MAX_BYTES = 512 * 1024;
// 文件名像主题/色板/设计令牌的，允许在里面定义颜色和字号。
const THEME_FILE = /(colou?r|theme|palette|token|typography|type|design|style|dimen)/i;
// 行尾的 // 注释（不含 URL 里的 ://）。
const TRAILING_COMMENT = /(^|[^:'"`/])\s+\/\/(?!\/).*$/;
const COMMENT = /^\s*(?:\/\/|\/\*|\*(?!\s*[{,])|<!--)/;

const SEV = ['P0', 'P1', 'P2', 'P3'];
const SEV_NAME = { P0: '严重', P1: '高', P2: '中', P3: '低' };
const ratioText = (r) => `${r}:1`;
const win = (lines, a, b) => lines.slice(Math.max(0, a), Math.max(0, b) + 1).join('\n');
const num = (s) => parseFloat(s);

// ---------- 规则 ----------
// 行规则：line(text, i, lines, f) 返回 true、false，或 { sev, msg } 覆盖默认级别和说明。
// 文件规则：file(f) 返回 [{ line, sev?, msg? }]。f = { path, lang, ext, lines, text, theme, layout }。
const RULES = [
  // ---- AI 味 ----
  {
    id: 'ai-purple-gradient', sev: 'P1', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: '紫/靛蓝渐变，是 AI 生成界面最典型的痕迹。改用品牌色的纯色，或同色相的明暗过渡',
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
    msg: 'Android Studio 新建项目模板自带的配色还在用，界面一看就是模板。换成按品牌推出来的色板',
    line(t, _i, _L, f) {
      const hit = colorsIn(t, f.lang).find((h) => TEMPLATE[h]);
      return hit ? { msg: `模板配色 ${TEMPLATE[hit]}（#${hit.toUpperCase()}）还在用，界面一看就是 Android Studio 模板。换成按品牌推出来的色板` } : false;
    },
  },
  {
    id: 'ai-purple-primary', sev: 'P2', langs: ['web', 'kotlin', 'swift', 'xml'], max: 1,
    msg: '主色/品牌色是紫或靛蓝，这是 AI 生成界面的默认主色。确认是品牌本身的选择；不是就按 ks-ui-style 重新定主色',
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
    msg: '直接用 Tailwind 默认的靛/紫当主色调（按钮、标签、强调）。改用项目自己的主色令牌',
    line: (t) => /(?:^|[\s"'`])(?:bg|text|border|ring)-(?:indigo|violet|purple)-(?:500|600|700)\b/.test(t),
  },
  {
    id: 'ai-gradient-text', sev: 'P2', langs: ['web', 'kotlin', 'swift'],
    msg: '渐变色文字，AI 生成页面的标题套路，也常常压低对比度。标题用实色，靠字号字重区分层级',
    line(t, _i, _L, f) {
      if (f.lang === 'web') return (/\bbg-clip-text\b/.test(t) && /\btext-transparent\b/.test(t)) || /(?:-webkit-)?background-clip:\s*text/.test(t);
      if (f.lang === 'kotlin') return /TextStyle\([^)]*\bbrush\s*=/.test(t) || /\bstyle\s*=.*\bbrush\s*=/.test(t);
      return /\.foregroundStyle\(\s*(?:\.?(?:linear|radial|angular)Gradient|LinearGradient|RadialGradient|AngularGradient)/.test(t);
    },
  },
  {
    id: 'ai-emoji-icon', sev: 'P1', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: '界面里用 emoji 当图标，各平台字体渲染不一、不能跟主题变色、读屏会念出来。换成项目图标库里的矢量图标（用户内容里的 emoji 不算）',
    // 只看界面代码：Compose 文件、SwiftUI 视图、带标记的前端文件、XML 资源和布局。
    // 只认默认按 emoji 显示的字符（或带 FE0F 的），☆ ✓ ⚠︎ 这类文字符号不算。
    line: (t, _i, _L, f) => f.ui && /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u.test(t),
  },
  {
    id: 'ai-sparkles', sev: 'P3', langs: ['web', 'kotlin', 'swift'],
    msg: '✨ 星星图标当"AI 功能"标识已经成了套路。考虑用描述具体动作的图标或文字',
    line: (t) => /\bSparkles(?:Icon)?\b|systemName:\s*"sparkles?"|\bAutoAwesome\b/.test(t),
  },
  {
    id: 'ai-glow-shadow', sev: 'P2', langs: ['web', 'kotlin', 'swift'],
    msg: '彩色发光阴影（零偏移大模糊、紫蓝色阴影），AI 味装饰。阴影用中性色、表达层级，不当发光特效',
    line(t, _i, _L, f) {
      if (f.lang === 'web') return /(?:^|[\s"'`])shadow-(?:purple|violet|indigo|fuchsia|pink|blue|cyan|sky)-\d{2,3}(?:\/\d+)?\b|\b(?:drop-)?shadow-\[0_0_|box-shadow:\s*0\s+0\s+\d{2,}px/.test(t);
      if (f.lang === 'swift') return /\.shadow\(\s*color:\s*\.(?:purple|indigo|blue|pink|cyan)\b/.test(t) || (/\.shadow\(\s*color:/.test(t) && hasPurple(t, 'swift'));
      return /(?:spot|ambient)Color\s*=/.test(t) && hasPurple(t, 'kotlin');
    },
  },
  {
    id: 'ai-glass-everywhere', sev: 'P2', langs: ['web', 'kotlin', 'swift'],
    msg: '毛玻璃/模糊到处用（一个文件 3 处以上）',
    file(f) {
      const re = { web: /backdrop-blur|backdrop-filter:\s*blur/, kotlin: /Modifier\.blur\(|\.blur\(\s*\d|haze(?:Child|Effect)\b/, swift: /\.(?:ultraThin|thin|regular|thick|ultraThick)Material\b/ }[f.lang];
      const hits = f.lines.map((t, i) => (re.test(t) && !COMMENT.test(t) ? i : -1)).filter((i) => i >= 0);
      return hits.length >= 3 ? [{ line: hits[0], msg: `一个文件里 ${hits.length} 处毛玻璃/模糊。毛玻璃只该用在浮层、导航栏这类需要透出底层的地方，当卡片装饰是 AI 味，还拖性能` }] : [];
    },
  },
  {
    id: 'ai-blob-background', sev: 'P2', langs: ['web'],
    msg: '装饰性的模糊光斑/极光背景，AI 落地页标配。删掉，或换成跟产品内容有关的视觉',
    line: (t) => (/\brounded-full\b/.test(t) && /\bblur-(?:2xl|3xl|\[\d{2,}px\])/.test(t)) || /@keyframes\s+(?:blob|aurora|float|glow|gradient)\w*/i.test(t),
  },
  {
    id: 'ai-copy', sev: 'P2', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: '空泛的营销套话（AI 文案味）。换成具体说明产品做什么、给谁用、有什么数字',
    line: (t) => /\b(?:unlock(?:ing)? the (?:full )?(?:power|potential)|supercharge|seamless(?:ly)?|elevate your|revolutioni[sz]e|effortless(?:ly)?|next[- ]generation|cutting[- ]edge|game[- ]chang|in today's (?:fast|digital)|empower(?:s|ing)? (?:you|your|teams)|transform (?:the way|your)|lightning[- ]fast|unleash)\b/i.test(t)
      || /赋能|一站式|全方位|极致体验|释放.{0,4}潜能|开启.{0,6}新篇章|颠覆|重新定义|无缝|助力.{0,6}腾飞|引领未来|智启/.test(t),
  },
  {
    id: 'ai-hover-lift', sev: 'P3', langs: ['web'],
    msg: '卡片悬停放大/上浮，AI 模板的默认动效。悬停反馈用颜色或边框，只给真能点的元素',
    line: (t) => /\bhover:(?:scale-1(?:0[2-9]|10)|-translate-y-\d)/.test(t),
  },
  // ---- 能静态判定的硬伤 ----
  {
    id: 'contrast', sev: 'P0', langs: ['web'],
    msg: '文字和背景对比度低于 4.5:1（CSS 同一规则块、或同一行 Tailwind 类名）',
    file(f) {
      const out = [];
      const report = (line, fg, bg, how) => {
        const r = contrast(fg, bg);
        if (r < 4.5) out.push({ line, msg: `${how}文字对比度 ${ratioText(r)}，低于 4.5:1${r >= 3 ? '（只有 24px 以上或 18.66px 粗体的大字可以接受 3:1）' : ''}` });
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
        if (fg && bg && twColor(fg[1]) && twColor(bg[1])) report(i, twColor(fg[1]), twColor(bg[1]), `text-${fg[1]} 在 bg-${bg[1]} 上，`);
      });
      return out;
    },
  },
  {
    id: 'low-contrast-text', sev: 'P1', langs: ['web', 'kotlin'],
    msg: '浅灰正文（text-gray-400、Color.Gray 之类），按白底算不到 4.5:1',
    file(f) {
      if (f.lang === 'kotlin') {
        return f.lines.flatMap((t, i) => {
          const m = !COMMENT.test(t) && t.match(/\bcolor\s*=\s*Color\.(Gray|LightGray)\b/);
          return m ? [{ line: i, msg: `文字用 Color.${m[1]}，白底上只有 ${ratioText(contrast(m[1] === 'Gray' ? '888888' : 'cccccc', 'ffffff'))}。用主题里的 onSurfaceVariant 之类的角色色` }] : [];
        });
      }
      // 页面里有深色背景时没法假设白底，不报。
      if (/(?:^|[\s"'`])(?:bg-(?:gray|slate|zinc|neutral|stone)-(?:800|900|950)|bg-black)\b/m.test(f.text)) return [];
      return f.lines.flatMap((t, i) => {
        const m = !COMMENT.test(t) && !/(?:^|[\s"'`])bg-/.test(t) && t.match(/(?:^|[\s"'`])text-((?:gray|slate|zinc|neutral|stone)-(?:300|400))(?![\w/-])/);
        return m ? [{ line: i, msg: `text-${m[1]} 当正文，按白底算对比度 ${ratioText(contrast(twColor(m[1]), 'ffffff'))}，低于 4.5:1。次要文字至少用 500` }] : [];
      });
    },
  },
  {
    id: 'hardcoded-color', sev: 'P2', langs: ['kotlin', 'swift', 'xml'],
    msg: '组件里写死颜色，深色模式和换肤都会出问题。放进主题，用语义角色色（primary、surface、onSurface…）',
    line(t, _i, _L, f) {
      if (f.theme) return false;
      if (f.lang === 'kotlin') return /\bColor\(0x[0-9a-fA-F]{8}\)/.test(t);
      if (f.lang === 'swift') return /\bColor\(\s*(?:red:|hex:|#colorLiteral)|\bUIColor\(\s*red:/.test(t);
      return f.layout && /android:(?:textColor|background|tint|backgroundTint)="#/.test(t);
    },
  },
  {
    id: 'hardcoded-font-size', sev: 'P2', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: '写死字号不走排版系统、不跟随系统字号；太小的升为 P1',
    line(t, _i, _L, f) {
      let m;
      if (f.lang === 'kotlin' && !f.theme && (m = t.match(/\bfontSize\s*=\s*(\d+(?:\.\d+)?)\.sp\b/))) {
        return num(m[1]) < 12 ? { sev: 'P1', msg: `字号 ${m[1]}sp 太小（正文不低于 14sp，最小 12sp）` } : { msg: '组件里写死 fontSize，绕过了 MaterialTheme.typography。用排版角色（bodyLarge、titleMedium…）' };
      }
      if (f.lang === 'swift' && (m = t.match(/\.font\(\s*\.system\(\s*size:\s*(\d+(?:\.\d+)?)/))) {
        return num(m[1]) < 11 ? { sev: 'P1', msg: `字号 ${m[1]}pt 太小，而且不跟随动态字体` } : { msg: '固定字号不跟随动态字体。用 .body、.headline 等文字样式，自定义字体用 relativeTo:' };
      }
      if (f.lang === 'web' && ((m = t.match(/font-size:\s*(\d+(?:\.\d+)?)px/)) || (m = t.match(/\btext-\[(\d+(?:\.\d+)?)px\]/))) && num(m[1]) < 12) {
        return { sev: 'P1', msg: `字号 ${m[1]}px 太小（正文 16px 起，最小 12px）` };
      }
      if (f.lang === 'xml' && (m = t.match(/android:textSize="(\d+(?:\.\d+)?)(sp|dp|px|dip)"/))) {
        if (m[2] !== 'sp') return { sev: 'P1', msg: `字号用了 ${m[2]}，不跟随系统字号设置。改用 sp` };
        if (num(m[1]) < 12) return { sev: 'P1', msg: `字号 ${m[1]}sp 太小（最小 12sp）` };
      }
      return false;
    },
  },
  {
    id: 'touch-target', sev: 'P1', langs: ['kotlin', 'swift', 'xml'],
    msg: '可点区域小于 48dp（Android）/ 44pt（iOS）',
    line(t, i, L, f) {
      let m;
      if (f.lang === 'kotlin' && (m = t.match(/\.size\(\s*(\d+)\.dp\s*\)/)) && num(m[1]) < 48 && (/clickable|onClick/.test(t) || /IconButton\(|\.clickable|\.toggleable|\.selectable/.test(win(L, i - 3, i)))) {
        return { msg: `可点元素只有 ${m[1]}dp，Android 最小触控区域 48dp。缩小的是图标就别改按钮尺寸，或用 minimumInteractiveComponentSize()` };
      }
      if (f.lang === 'swift' && (m = t.match(/\.frame\(\s*width:\s*(\d+)\s*,\s*height:\s*(\d+)/)) && Math.min(num(m[1]), num(m[2])) < 44 && /Button\s*[({]|\.onTapGesture/.test(win(L, i - 4, i)) && !/contentShape/.test(win(L, i, i + 3))) {
        return { msg: `可点区域 ${m[1]}×${m[2]}，iOS 最小 44×44pt。加 padding 再配 .contentShape(Rectangle())，不要只缩图标` };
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
        return small.length && !/minHeight="(?:4[89]|[5-9]\d|\d{3,})dp"/.test(text) ? [{ line, msg: `${tag} 只有 ${Math.min(...small)}dp，最小触控区域 48dp` }] : [];
      });
    },
  },
  {
    id: 'missing-label', sev: 'P0', langs: ['web', 'kotlin', 'swift', 'xml'],
    msg: '只有图标的按钮没有无障碍文字',
    line(t, i, L, f) {
      if (f.lang === 'kotlin') {
        return /contentDescription\s*=\s*null/.test(t) && /IconButton\(/.test(win(L, i - 4, i)) && !/semantics|contentDescription\s*=\s*"/.test(win(L, i - 4, i))
          ? { msg: '图标按钮的 contentDescription 是 null，读屏用户不知道这个按钮做什么。写上动作，比如"删除"' } : false;
      }
      if (f.lang === 'swift') {
        return /Button\s*(?:\(\s*action:[^)]*\))?\s*\{\s*$/.test(t) && /^\s*Image\(systemName:/.test(L[i + 1] || '') && !/accessibilityLabel|Label\(|Text\(/.test(win(L, i, blockEnd(L, i)))
          ? { sev: 'P1', msg: '只有图标的按钮没写 accessibilityLabel，VoiceOver 只能念 SF Symbol 的名字。用 Button("删除", systemImage:) 或加 .accessibilityLabel' } : false;
      }
      if (f.lang === 'web') {
        return /<button\b(?![^>]*\b(?:aria-label|aria-labelledby|title)=)[^>]*>\s*<(?:svg|[A-Z]\w*)\b[^>]*?(?:\/>|>[\s\S]*?<\/svg>)\s*<\/button>/.test(t)
          ? { msg: '只有图标的按钮没有 aria-label，读屏念不出它做什么' } : false;
      }
      return false;
    },
    file(f) {
      if (f.lang !== 'xml') return [];
      return xmlElements(f).flatMap(({ tag, text, line }) => {
        const need = /(?:^|\.)ImageButton$/.test(tag) || (/(?:^|\.)(?:ImageView|AppCompatImageView|ShapeableImageView)$/.test(tag) && /android:(?:clickable="true"|onClick=)/.test(text));
        return need && !/android:contentDescription=|importantForAccessibility="no"/.test(text) ? [{ line, msg: `${tag} 可以点但没有 contentDescription，读屏念不出它做什么` }] : [];
      });
    },
  },
  {
    id: 'zoom-disabled', sev: 'P0', langs: ['web'],
    msg: '禁止了页面缩放，低视力用户没法放大。删掉 user-scalable=no 和 maximum-scale=1',
    line: (t) => /user-scalable\s*=\s*(?:no|0)\b|maximum-scale\s*=\s*1(?:\.0)?(?![\d.])/.test(t),
  },
  {
    id: 'focus-removed', sev: 'P1', langs: ['web'],
    msg: '去掉了焦点轮廓，又没看到替代样式，键盘用户看不到焦点在哪。用 :focus-visible 给一个清楚的焦点环',
    // 样式表：只报 :focus 规则里去掉 outline、块里又没有别的焦点样式、整个文件也没有 :focus-visible 的情况。
    // 其余文件看 Tailwind 类名：同一行去掉 outline 又没有 ring/focus-visible。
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
    msg: '有循环动画但没处理减弱动态效果',
    file(f) {
      // 只管无限循环的装饰动画；转圈加载属于必要动效，不报。
      const anim = f.lang === 'web' ? (CSSISH.has(f.ext) || MARKUP.has(f.ext) ? /animation(?:-iteration-count)?:(?![^;]*(?:spin|load|rotat))[^;]*infinite/ : null) : /\.repeatForever\(/;
      const guard = f.lang === 'web' ? /prefers-reduced-motion/ : /accessibilityReduceMotion|reduceMotion/;
      if (!anim || guard.test(f.text)) return [];
      const at = f.lines.findIndex((t) => anim.test(t));
      return at >= 0 ? [{ line: at, msg: f.lang === 'web' ? '无限循环的动画没处理 prefers-reduced-motion，晕动症用户关不掉' : '无限循环动画没看 accessibilityReduceMotion' }] : [];
    },
  },
];

// 从第 i 行的 { 数到配对的 }，再带上紧跟的修饰符行（以 . 开头），返回最后一行的下标。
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

// Android XML：把每个元素（可能跨多行）切出来。
function xmlElements(f) {
  const out = [];
  for (const m of f.text.matchAll(/<([A-Za-z][\w.]*)\b[^>]*>/g)) {
    out.push({ tag: m[1], text: m[0], line: f.text.slice(0, m.index).split('\n').length - 1 });
  }
  return out;
}

// ---------- 扫描 ----------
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
        if (t.length > 3000 || COMMENT.test(t) || /ksui-ignore/.test(t) || /ksui-ignore/.test(lines[i - 1] || '')) return;
        const r = rule.line(t.replace(TRAILING_COMMENT, '$1'), i, lines, f);
        if (r) hits.push({ line: i, ...(typeof r === 'object' ? r : {}) });
      });
    }
    if (rule.file) for (const h of rule.file(f)) if (!/ksui-ignore/.test(lines[h.line] || '')) hits.push(h);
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
  const head = `ksui 扫描：${files} 个文件，${findings.length} 条（${SEV.map((s) => `${s} ${SEV_NAME[s]} ${count[s]}`).join(' · ')}）`;
  const lines = [head];
  let cur;
  for (const x of findings) {
    const r = path.relative(cwd, path.resolve(x.file));
    const rel = !r || r.startsWith('..') ? x.file : r;
    if (rel !== cur) { lines.push('', rel); cur = rel; }
    lines.push(`  ${String(x.line).padStart(4)}  ${x.sev} ${x.id}  ${x.msg}`, `        │ ${x.code}`);
    if (x.more > 0) lines.push(`        （同一规则在这个文件还有 ${x.more} 处）`);
  }
  if (!findings.length) lines.push('', '没有发现能静态判定的问题。这不代表界面没问题，审美和布局仍要按 ks-ui-review 人工看。');
  return lines.join('\n');
}

function main(argv) {
  const args = argv.slice(2);
  const flag = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
  const bool = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
  const cmd = args.shift() || 'help';
  if (cmd === 'contrast') {
    const [a, b] = args.map((c) => parseColor(c, /^0x/i.test(c)) || twColor(c));
    if (!a || !b) { console.error('用法：ksui contrast <颜色1> <颜色2>，颜色可以是 #RRGGBB、0xAARRGGBB 或 Tailwind 名字（slate-500）'); return 2; }
    const r = contrast(a, b);
    console.log(`对比度 ${ratioText(r)}：正文${r >= 4.5 ? '达标' : '不达标'}（4.5:1），大字/图标${r >= 3 ? '达标' : '不达标'}（3:1），AAA ${r >= 7 ? '达标' : '不达标'}（7:1）`);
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
  console.log(`ksui：界面静态扫描（AI 味 + 能静态判定的硬伤）
  scan [路径...] [--min P2] [--fail-on P1] [--json]   扫目录或文件，默认当前目录
  contrast <颜色1> <颜色2>                            算 WCAG 对比度
  rules                                               列出所有规则
某行不想报：在这一行或上一行写注释 ksui-ignore。`);
  return 0;
}

module.exports = { scanText, contrast, parseColor, isPurple, twColor, RULES };
if (require.main === module) process.exitCode = main(process.argv);
