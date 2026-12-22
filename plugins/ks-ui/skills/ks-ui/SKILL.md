---
name: ks-ui
description: KnifelfSkill 界面扩展包的入口。在 Web、Android（Compose/XML）、iOS（SwiftUI）项目里写新页面、改界面、审查界面，或用户说"界面有 AI 味""看起来像模板""不够专业""帮我审一下 UI""定个风格/配色/字体"时先加载它：它告诉你转到审核技能还是风格技能，以及和各平台扩展包怎么分工。Use for UI design review, de-AI-ifying interfaces, style, color and typography decisions on web, Android and iOS.
---

# 界面扩展入口

目标：界面不出硬伤，也看不出是 AI 套模板做的。流程仍按通用技能走（ks-clarify、ks-plan、ks-verify、ks-review），这里只管视觉和体验质量。项目已有的设计系统优先，只在它缺的地方补。

## 专项技能

| 情况 | 加载 |
|------|------|
| 审查现有界面、一次界面改动或截图；用户说"有 AI 味""像模板""不专业" | `ks-ui-review` |
| 新做页面或应用、改版，要定风格、配色、字体、间距 | `ks-ui-style` |

写新界面时先用 `ks-ui-style` 定方向，写完交付前再过一遍 `ks-ui-review`。

## 和平台扩展包的分工

本包管跨平台的视觉和体验规则、AI 痕迹和风格选择。平台细节在各自的包里，装了就一起用，本包不重复：

- Web：可访问性、表单、焦点、国际化等实现细则在 `ks-frontend` 的界面质量审查里。
- iOS：动态字体、VoiceOver、窗口适配、Liquid Glass 的用法在 `ks-ios` 的界面技能里。
- Android：Compose 性能、全面屏和大屏适配在 `ks-android` 里。

没装对应平台包时，`ks-ui-review` 的规则清单也覆盖各平台最要紧的几条。

## 静态扫描 ksui

`ks-ui-review` 目录下的 `ksui.js` 零依赖，只要 `node`，只读文件、不联网。它找能静态判定的 AI 痕迹和硬伤（紫蓝渐变、模板配色、emoji 当图标、对比度不够、无标签图标按钮、触控区域太小、写死字号颜色等），按 P0～P3 给出"文件:行"。用法见 `ks-ui-review`。ultracode 开着时它和本包照常可用。

## 来源

规则和风格知识提炼自 [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)（Next Level Builder，MIT）：它的 UX 规则表、原生应用专业规则、交付前清单、风格库和各品类的反模式。用中文重写，补上了原作没有的审核流程、分级和扫描器。

没有照搬的部分和原因：

- **配色表**：原作 194 套配色里 179 套主色直接是 Tailwind 默认色，给"AI/聊天机器人"品类推荐的就是 `#6366F1`/`#7C3AED` 紫色，而它自己的反模式表里又有 14 处写着"避免 AI 紫/粉渐变"。默认色板本身就是 AI 味的主要来源，所以本包只保留"按品类定色彩方向"的思路，配色改成从品牌色推导。
- **Python 检索脚本和 1.3 MB 的 CSV 库**：要 Python，审核时用处不大。保留下来的是提炼后的规则和一张精简风格表。
- **安装器、MCP 配置和权限设置**：原仓库的 `cli/` 安装器、`stack/` 里的 `.mcp.json`（每次拉最新版的 MCP 服务）、放宽权限的 `settings.json` 和 `setup.sh` 都没带过来。原仓库没有遥测。
