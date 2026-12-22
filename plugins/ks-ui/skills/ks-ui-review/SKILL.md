---
name: ks-ui-review
description: Review a UI for AI-look and real defects with the ksui scanner plus a manual checklist, graded P0-P3. Use for "review my UI", design audits or screenshots.
---

# 界面审核

只读审核，出报告，不改文件。用户同意后再按报告修。

## 1. 定范围

审用户点名的文件、页面或改动。没点名时，审本次改动里的界面文件（`git diff --name-only` 里的样式、组件、布局、Compose、SwiftUI 文件）；没有改动就问用户审哪几个页面。先读项目的设计系统：主题、颜色和字体令牌、组件库，后面的判断以它为准。

## 2. 跑扫描器

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/ks-ui-review/ksui.js" scan <目录或文件...>
```

Claude Code 会把 `${CLAUDE_PLUGIN_ROOT}` 换成本扩展包的路径。命令里还留着这个字样时（Codex、omp），改用本技能目录下 `ksui.js` 的绝对路径。

| 参数 | 用途 |
|------|------|
| `--min P1` | 只看 P1 及以上 |
| `--fail-on P1` | 有 P1 及以上时退出码为 1，可放进 CI |
| `--json` | 机器可读输出 |
| `contrast <色1> <色2>` | 算对比度，色值可写 `#RRGGBB`、`0xAARRGGBB` 或 `slate-500` |
| `rules` | 列出全部规则 |

扫描结果是线索，不是结论：每条都打开代码核实再写进报告。确认是误报的，在报告里说明；用户同意后可以在那一行或上一行加注释 `ksui-ignore`。扫描器默认跳过测试、预览数据和构建脚本目录。

## 3. 人工审查

扫描器只看得到字面量。剩下的按顺序人工看：

1. **[rules.md](rules.md)**：十类规则，按优先级从可访问性到图表，每条带各平台的具体数值。
2. **[ai-tells.md](ai-tells.md)**：AI 痕迹清单。扫描器能抓的标了规则名，抓不到的（卡片套卡片、三张一样的功能卡、样样居中、千篇一律的大圆角、假数据等）逐条对照。

能把界面跑起来就看实物，并在报告里写明看了什么：Web 在 375、768、1440 三个宽度和深色模式下看；Android 看预览或截图，再试系统字号 200% 和深色主题；iOS 看最大动态字体和深色模式。没看实物就说只读了代码。

## 4. 分级

| 级别 | 含义 | 例子 |
|------|------|------|
| P0 严重 | 有人用不了，或不满足 WCAG AA | 正文对比度低于 4.5:1、图标按钮没有无障碍文字、禁止缩放、键盘到不了、关键操作只能靠手势 |
| P1 高 | 一眼能看出的 AI 味，或明显的体验问题 | 紫蓝渐变、emoji 当图标、模板配色没换、触控区域太小、字号过小、去掉焦点框 |
| P2 中 | 打磨问题，改了明显更好 | 写死颜色和字号、毛玻璃滥用、渐变文字、发光阴影、套话文案、没处理减弱动效 |
| P3 低 | 品味建议 | 星星图标当 AI 标识、悬停放大上浮 |

P0 和 P1 不修不该上线；P2、P3 由用户决定。分清"坏了"和"我更喜欢"：后者最多 P3。

## 5. 报告格式

```
界面审核：<范围>
结论：可以上线 / 修完 P0、P1 再上 / 需要返工
AI 味：重 / 中 / 轻（一句话说最主要的几处）
看了什么：扫描器（N 个文件）、读了哪些文件、实物看了哪些页面和状态

P0
- 文件:行 观察到的问题 → 为什么是问题 → 改法
P1 …  P2 …  P3 …

做得好的地方（保留）
- …
```

每条先写观察，再写依据，最后写改法；改法引用项目自己的令牌和组件。没有发现就写"没有发现"，不硬凑。不写开场白。

## 6. 修的时候

用户同意后按 P0 → P1 → P2 的顺序修。去 AI 味要换方向的（重定主色、换字体、改布局），按 `ks-ui-style` 先定方向再动手，不要一处处零碎替换。修完重跑扫描器，P0、P1 清零，并按 `ks-verify` 跑项目的测试和构建。

## 来源

规则、分级思路和交付前清单提炼自 [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)（MIT）的 `references/quick-reference.md`、`references/pro-rules.md`、`data/ux-guidelines.csv`、`data/app-interface.csv`、`data/ui-reasoning.csv` 的反模式列，以及 `stack/` 里设计评审代理的报告结构。扫描器为重新编写。
