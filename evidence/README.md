# KnifelfSkill 技能依据清单

技能里能分对错的技术说法，依据记在这里；意思相近的合成一条。放在技能外面，是为了不占会话的 token。

| 部分 | 条数 | 属实 | 有误，已改 | 分库或版本，已补 | 没依据，已删或改口 | 约定，不是事实 |
|------|------|------|------|------|------|------|
| [core](core.md) | 93 | 59 | 5 | 13 | 4 | 12 |
| [kkandroid](kkandroid.md) | 66 | 32 | 6 | 15 | 7 | 6 |
| [kkbackend](kkbackend.md) | 31 | 9 | 8 | 7 | 3 | 4 |
| [kkfrontend](kkfrontend.md) | 26 | 7 | 3 | 10 | 3 | 3 |
| [kkios](kkios.md) | 40 | 16 | 6 | 9 | 5 | 4 |
| [kkui](kkui.md) | 17 | 6 | 5 | 2 | 1 | 3 |
| **合计** | 273 | 129 | 33 | 56 | 23 | 32 |

## 结论是什么意思

- **属实**：在官方文档、源码或实际运行里找到了同样的说法，技能原样保留。
- **有误，已改**：原来的写法和依据不符，已经按依据改写。
- **分库或版本，已补**：原来当成通用做法写，其实换个库或版本就不成立。技能里已写清适用的库和版本，其余情况写明去查哪里。
- **没依据，已删或改口**：找不到依据的数字或断言，已经删掉，或改成不带数字、不下断言的说法。只有上游技能（Google、Vercel、Paul Hudson 等人的仓库）这么写、找不到官方文档或源码印证的，也算没依据。
- **约定，不是事实**：流程要求、数值偏好、审美取舍。没有对错，技能里按"做法"写，不冒充标准。

纯流程性的句子（先问再写、怎么分组报告之类）不逐句列，每个技能合并成一条"约定"。

## 查证时用的版本

| 来源 | 版本或提交 |
|------|-----------|
| androidx（各版本 api 文件和源码） | 81a15b38，2026-12-24 |
| Android 框架源码 | AOSP 镜像 1cdfff55（2025-03）；Android 17 用 GrapheneOS platform_frameworks_base 15b24f01 |
| Robolectric / Gson / Retrofit | 2cf2748 / e44a74a / 15c7337 |
| android/skills（含随附的官方文档） | c3391a1，2026-12-24 |
| PostgreSQL 文档 / PgBouncer 文档 | 8a2dc9a / edbf639 |
| 本地实测 | PostgreSQL 16.16、PgBouncer 1.22、node-postgres 2a5850f、postgres.js ea2eacb、react 19.3.1、node 22 |
| react.dev / Next.js 文档 | 3d9862b / b3c35fb0（Next 16.5） |
| 浏览器支持 | npm 包 web-features、@mdn/browser-compat-data，2026-12-25 安装 |
| Apple 文档 | developer.apple.com，2026-12-25 读取 |
| swift-evolution | d0aae69 |
| WCAG 2.2 | w3c/wcag 仓库 main，2026-12-25 读取 |
| ui-ux-pro-max-skill | 5d580c3，2026-12-25 |
| Claude Code 文档 / Codex 源码 / omp 源码 / gh 源码 | 2026-12-25 读取 / f8cc658 / 197d70f / 0c8853f |
| Cursor（Grok Build）文档 / `@cursor/sdk` / grok-build 源码 | 2026-12-25 版 / 1.7.0 / 2bdd1d6a |
| OpenCode 1 源码 / OpenCode 2 源码和文档 | v1.19.6 / d348fa40，2026-12-25 |
| 用假模型实测的宿主 | grok 1.0.116、opencode-ai 1.19.6、@opencode/cli 2.6.7、omp 19.8.14；0.17.0 的模型和窗口设置另用 Claude Code 2.1.358、Codex 0.180.0、omp 19.9.2、grok 1.0.122、@opencode/cli 2.7.0 |

## 没能核实的部分

- 这里没有 Xcode 和 Swift 编译器，也没有 Android SDK 和真机。iOS 和安卓的结论来自文档和源码，没有编译运行过。
- Cursor 应用没有跑过：它要桌面环境和账号。结论来自文档、官方发布的 SDK 和官方示例插件。
- OpenCode 和 grok 只接过按脚本回复的假模型，没有登录过。
- 子 agent 窗口只在 tmux 里实测过。macOS Terminal、iTerm2、Ghostty 和 Linux 桌面终端只测了打开它们的命令。
- 没有登录 Codex 和 omp，改动后的技能没有在这两边的真实会话里跑过；Claude Code 只做了插件校验，没有登录会话。
- KSP 2.3.6 的发布说明没读到（抓取限流），所以删掉了 `KSP ≥ 2.3.6` 这个要求。
- RFC 9110 官网打不开，用的是 HTTP 工作组仓库里的同名源文件。

## 怎么维护

改技能里的技术说法时，同时改这里对应的一行：写清说法、依据（文档页、源码文件或实测命令）、库的版本和日期。写不出依据，就不要写进技能；只在某个库或版本成立的，写明是哪个。
