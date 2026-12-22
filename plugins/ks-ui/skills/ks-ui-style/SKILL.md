---
name: ks-ui-style
description: Pick a style, palette, type scale and spacing that avoid AI defaults. Use when starting a new screen or app, or redoing its look.
---

# 定界面风格

目标：做出来像这个产品自己的界面，而不是"AI 生成的 SaaS 模板"。每个决定都要能说出理由；说不出理由的默认值（靛紫、Inter、`rounded-2xl`、三张功能卡）就是 AI 味的来源。

## 1. 先看已有的

读主题和令牌文件（Tailwind 配置或 `@theme`、CSS 变量、Compose 的 `Color.kt`/`Theme.kt`/`Type.kt`、iOS 的 Asset Catalog 和样式常量）、组件库和现有页面。有设计系统就照着做，只补它缺的；不要为一个新页面另起一套。下面的步骤只在没有、或用户要改版时做。

## 2. 定方向

先弄清三件事，答不出就问用户（一次一个问题）：产品类型和行业、用户是谁在什么场景下用、品牌已有的颜色或参照。然后：

1. 在 [styles.md](styles.md) 的品类表里找到最接近的一行，选一种主风格，最多再加一种辅助。
2. 写三行设计简报，放进计划或回复里：调性（三个形容词）、参照物（一两个真实产品）、明确不要什么。
3. 用户给了参照或品牌规范时，以它为准，品类表只作提醒。

## 3. 配色

- **主色从品牌来**：用品牌色；没有品牌色就按品类表的色彩方向选一个色相，再避开默认值（`#6366F1`、`#4F46E5`、`#7C3AED`、`#8B5CF6`、`#3B82F6`、`#2563EB`）。产品就是紫色品牌时可以用紫，但要是自己的紫。
- **按色阶生成**：同一色相做出 50～950 的明暗阶梯。Web 用 `oklch()` 固定色相、按亮度取值；Android 用 Material Theme Builder 从种子色生成 Material 3 色板，Android 12+ 可再开动态取色；iOS 在 Asset Catalog 里给浅色和深色各定一值。
- **中性色带一点主色**：灰色往主色色相偏一点点，比纯灰或 Tailwind 的 slate 更有自己的味道。
- **角色有限**：主色、一个强调色（可选）、中性色阶、成功/警告/错误/信息四个语义色。强调色只给一种东西用。
- **深色主题单独定**：降饱和、提亮，背景用深灰而不是纯黑，表面靠亮度区分层级。
- **验证**：主要的前景/背景组合都用 `node <ksui.js 路径> contrast <前景> <背景>` 算一遍，正文 ≥ 4.5:1、大字和图标 ≥ 3:1，浅色深色都要过。

## 4. 字体

- **原生应用用系统字体**：Android 走 `MaterialTheme.typography`（Roboto 或品牌字体），iOS 用系统字体和动态字体样式。要换品牌字体就在主题里整体换，不在组件里单独设。
- **Web**：标题和正文可以同一款，用字重和字号拉开层级；需要个性时选一款有特点的标题字体配一款稳的正文字体。Inter 不是错，但不要只因为它是默认就用。
- **中文**：字体栈 `"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Noto Sans SC", "Microsoft YaHei", sans-serif`；正文行高 1.6 左右，不用斜体，不调字间距。
- **字号阶梯**：一组固定的值（如 12/14/16/18/24/32/40），每个都有用途；标题 600～700、正文 400、标签 500。

## 5. 间距、圆角、阴影

- 间距按 4/8 阶梯，组内紧、组间松；大屏加大左右留白并限制内容宽度。
- 圆角一套档位，随元素大小变化；嵌套时内圆角 = 外圆角 − 内边距。按风格定基调：瑞士极简接近直角，友好类产品圆一些，但不是处处 `rounded-2xl`。
- 阴影最多三档，用中性色表达层级；深色模式用表面亮度代替阴影。

## 6. 布局

- 内容先行：先确定页面要让人做成的那一件事，把最有说服力的内容（真实截图、数据、示例）放前面，不套"标题 + 三张功能卡 + 评价 + 价格"的模板。
- 每屏一个主操作；内容分量不同就给不同的大小和位置，不必样样对称、样样居中。
- 用真实数据和文案做界面，空状态、加载、出错、超长文本都要设计到。

## 7. 平台惯例

- **Android**：Material 3 组件（顶栏、导航栏、FAB、底部弹层），全面屏和预测性返回，触控区域 48dp。Compose 细节看 `ks-android`。
- **iOS**：NavigationStack/TabView、SF Symbols、系统字体和语义色，触控区域 44pt；Liquid Glass 只在用户要求时用。细节看 `ks-ios`。
- **Web**：响应式断点、语义化 HTML、可见焦点、尊重减弱动态效果。细节看 `ks-frontend`。

## 8. 交付前

1. 把选定的颜色、字体、间距、圆角写进项目的主题或令牌文件，组件只引用令牌。
2. 对新写的界面文件跑 `ksui.js scan`，P0、P1 清零。
3. 按 `ks-ui-review` 的 [AI 痕迹清单](../ks-ui-review/ai-tells.md) 自查一遍，再按 `ks-verify` 跑项目的构建和测试，能看实物就看实物。

## 来源

风格方向和品类表提炼自 [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)（MIT）的 `data/styles.csv`、`data/products.csv`、`data/ui-reasoning.csv` 和 `data/typography.csv`。原作配色表里的具体色值大多是 Tailwind 默认色，这里只保留色彩方向，改成从品牌色推导；原作给 AI 产品推荐的紫色主色改成了中性底加品牌强调色。
