# KnifelfSkill

[English](README.md) | 简体中文

KnifelfSkill 是一套给 AI 编程助手用的通用开发规范插件，会话开始时自动生效。它把三类长处合在一起：

- **流程纪律**：动手前先澄清需求、写计划，先写失败测试，先找根因再修，说"完成"前必须跑命令看到输出。
- **先有证据**：同一个问题换个库或版本，解法就可能不同。技能先看项目实际用的库和版本，再按那一版的文档给做法；确认不了就说没核实。
- **精简原则**：写代码前走七步阶梯，能不写就不写；测试求精不求多；精简时绝不砍校验、错误处理和安全相关代码。

支持 Claude Code、Codex、omp（Oh My Pi）、Cursor（2026 年 11 月改名 Grok Build）和 OpenCode。

## 能力

### 你来叫

| 命令 | 得到什么 | 会动什么 |
|------|---------|---------|
| `/kkreview [PR、分支、提交或文件]` | 审查一次改动：先查正确性和安全，再看负载、缺的测试、性能和多余代码 | 只读 |
| `/kkaudit [目录]` | 审计整个仓库：最要紧的十个 bug、风险和过度设计，加上可以删的代码 | 只读 |
| `/kkdebt [标记]` | 汇总 `shortcut:` 注释，生成技术债清单 | 只读 |
| `/kkinit` | 项目说明（简介、目录职责、约定、测试、易踩的坑）和构建、测试、跑单个测试、lint、运行命令，之后每个新会话都直接了解项目 | 你同意草稿后写 AGENTS.md，CLAUDE.md 只引用它 |
| `/kkpr <issue、任务或 PR 链接>` | 从任务做到 PR，并循环审查修复。只有你输入命令才会开始，用文字提到时助手会提醒你输入 | 你同意后推分支、开 PR、在 PR 上评论，不合并 |
| `/kk [lite、full、ultra、off]` | 切换强度；不带参数时显示帮助，列出已装的全部技能和版本号 | 不动文件 |
| `/kk config [键=值 ...]` | 给每个阶段选模型，让子 agent 在新窗口里跑（[说明](#子-agent-用什么模型在哪里跑)） | 用户目录或项目里的 `.knifelfskill` |

以上写法在 Claude Code、Cursor、Grok Build 和 OpenCode 1 里通用。Codex 里输入 `$kkreview`，omp 里输入 `/skill:kkreview`，OpenCode 2 里输入 `@kkreview`。

### 自动生效

| 技能 | 做什么 | 会动什么 |
|------|-------|---------|
| 核心规范（自动注入） | 技能路由、先有证据再给建议、七步阶梯、四条铁律和借口清单、测试求精、安全底线、强度档位 | 不动文件 |
| `kkclarify` | 需求澄清：一次问一个问题，给方案和推荐，确认设计后才写代码 | 设计说明写到 `docs/knifelfskill/specs/` |
| `kkplan` | 写计划：拆成几分钟能做完的小任务，写清文件、失败测试和验证命令 | 计划写到 `docs/knifelfskill/plans/` |
| `kktdd` | 测试驱动开发：红 → 绿 → 整理，用表驱动的少量测试覆盖尽量多的边界 | 测试和代码 |
| `kkdebug` | 系统化调试：四步找根因，三次修不好就停下来质疑设计 | 测试和代码 |
| `kklocate` | 快速定位代码：本地代码图谱一次查出定义、源码、引用和影响面，再按定位阶梯补搜 | 索引放在 `.kkgraph/`，不会进 git |
| `kksubagent` | 子 agent 实现加独立审查：每个任务换一个新的实现者，互不依赖的任务同时做；另一个 agent 按改动量和风险分几次审查，不是每个任务审一次。执行计划时由你选用 | 代码，每个任务提交一次 |
| `kkverify` | 完成前验证：没跑命令、没看到输出，不说完成 | 运行测试和构建 |
| 完成拦截（hook） | 一轮里改了代码、之后没跑测试或构建就想结束时拦一次 | 不动文件 |

设计说明和计划不提交：写第一份时，hook 会把 `docs/knifelfskill/` 加进这个仓库的本地忽略列表（`.git/info/exclude`），不改你的 `.gitignore`。想让它们进 git，就在 `.gitignore` 里写一行 `!docs/knifelfskill/`。以前提交过的文件仍然被跟踪。

### 装上之后有什么变化

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/test-first.zh.dark.svg">
  <img alt="各场景先写测试、看到失败再改的比例：装插件 33/33 次，不装 5/42 次。" src="eval/charts/test-first.zh.light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/context.zh.dark.svg">
  <img alt="各场景上下文净增：14 个里有 12 个装插件多用约 1800 到 4600 token，1 个持平，最大的一个更少。" src="eval/charts/context.zh.light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/production-code.zh.dark.svg">
  <img alt="各场景新增业务代码：14 个里有 13 个装插件更少或一样，请求重试多 1 行。" src="eval/charts/production-code.zh.light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/test-code.zh.dark.svg">
  <img alt="各场景新增测试代码：有多有少，最大的任务上装插件少得多。" src="eval/charts/test-code.zh.light.svg">
</picture>

柱子是 14 个场景的平均值，装插件共 33 次，不装共 42 次。两组的隐藏验收全部通过。样本小，一个模型，不是真实安装；其中 10 个场景也是调规则时用过的。

### 技能的依据

技能里的技术说法在 2026-12-25 对过官方文档、库的源码或实际运行。[evidence/](evidence/README.md) 列出结论、出处和版本，只有上游技能这么写、找不到别的依据的，已经删掉，也列在里面。这些文件放在技能外面，不占会话的 token。

答案随库或版本变的地方，技能里都分开写了：JSON 库和图片库、Hilt 和 Paparazzi 配 AGP 9、连接池和数据库驱动、迁移工具、React Compiler、Next.js 缓存、Swift 和 Xcode 版本。没列到的库，技能让助手去查它的文档，不凭印象给答案。

### 平台扩展包

通用技能管流程，扩展包装的是各平台上模型容易做错、需要专门知识的地方。每个扩展包都提炼自该平台知名的开源技能仓库，精简改写并接入 KnifelfSkill 的流程。每个包有一个入口技能，在对应项目里自动加载，再按情况转到专项技能。

| 扩展包 | 专项技能 | 提炼自 |
|-------|---------|-------|
| `kkandroid` | 测试体系（`kkandroid-testing`）、Compose 性能（`kkandroid-compose-perf`）、ANR 审计与堆栈诊断（`kkandroid-anr`）、R8 规则和只在 release 出现的崩溃（`kkandroid-r8`）、Intent/权限/JNI 安全（`kkandroid-security`）、全面屏/大屏/AGP 9/XML 迁 Compose/Navigation 3（`kkandroid-modernize`） | Google 官方 [android/skills](https://github.com/android/skills) |
| `kkfrontend` | React/Next.js 性能（`kkfrontend-react-perf`）、网页界面清单（`kkfrontend-ui-review`，装了 `kkui` 时并入 `kkui-review`）、组件组合模式（`kkfrontend-components`） | Vercel 的 [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) |
| `kkbackend` | PostgreSQL 最佳实践（`kkbackend-postgres`）、接口/错误/鉴权/零停机迁移（`kkbackend-api`） | [supabase/agent-skills](https://github.com/supabase/agent-skills)、[wshobson/agents](https://github.com/wshobson/agents) |
| `kkios` | SwiftUI（`kkios-swiftui`）、可访问性与窗口适配（`kkios-design`）、Swift 并发（`kkios-concurrency`） | [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill)、[AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill)、[AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) |
| `kkui` | 界面审核与去 AI 味（`kkui-review`，带扫描器 kkui）、风格配色字体选择（`kkui-style`），Web、Android、iOS 通用 | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |

扩展包是同一个市场里的独立插件，先装 `knifelfskill`，再装你需要的扩展包，安装命令见下面各宿主。原仓库里更专门的领域（比如 Wear OS、车载、端侧 AI、Supabase 平台功能）没有提炼，入口技能会在遇到时建议安装官方技能。

### 界面扩展包（`kkui`）

专治界面的"AI 味"，Web、Android（Compose/XML）、iOS（SwiftUI）通用，提炼自 [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)（MIT）。原作只管生成界面、没有审核，本包补上了：

- `kkui-review`：审查界面都从这里开始。先跑扫描器，再按十类规则（可访问性、触控、性能观感、风格一致、布局、字体颜色、动效、表单、导航、图表）和 AI 痕迹清单人工审查，按 P0～P3 分级，每条给"文件:行"、原因和改法。网页项目装了 `kkfrontend` 时，会一并检查 `kkfrontend-ui-review` 的清单，合成一份报告。
- `kkui-style`：新界面先沿用项目的设计系统；没有时按产品品类选风格方向，从品牌色推导色板，定字号阶梯、间距、圆角，遵守各平台惯例。
- `kkui.js`：零依赖扫描器，只要 `node`，只读文件、不联网。能静态判定的 21 条规则，包括紫蓝渐变、Android Studio 模板配色、默认靛紫主色、emoji 当图标、渐变文字、毛玻璃滥用、发光阴影、套话文案，以及对比度（CSS 规则块和同一行的 Tailwind 类名都算）、无标签图标按钮、触控区域、写死的字号颜色、禁止缩放、去掉焦点框、没处理减弱动效。`--fail-on P1` 可以放进 CI。

原作的配色表没有照搬：194 套配色里 179 套主色直接是 Tailwind 默认色，给 AI 产品推荐的就是 `#6366F1` 紫色，本包把默认色板看作 AI 味的主要来源，所以只保留"按品类定色彩方向"，色值改成从品牌推导。原作的 Python 检索脚本、1.3 MB CSV 库、`cli/` 安装器和 `stack/` 里的 MCP 配置、放宽权限的设置都没带过来；在原仓库里没有找到遥测（5d580c3）。

扫描器在真实项目上的结果（本机，node 22）：

| 项目 | 文件 | 结果 | 用时 |
|------|------|------|------|
| ui-ux-pro-max-skill 自带的示例页和图库 | 39 | 40 条：紫蓝渐变、渐变文字、模糊光斑、毛玻璃、白字在 blue-500 上 3.68:1、10px 字号 | 0.06 秒 |
| excalidraw/excalidraw | 728 | 25 条：`maximum-scale=1, user-scalable=no`、白字在粉底上 1.91:1、emoji 当图标、:focus 去掉 outline、10px 字号；品牌紫标 P2 提醒确认 | 0.5 秒 |
| android/nowinandroid | 254 | 2 条：字符串里的 ⚠️、品牌紫主色（P2 提醒确认） | 0.15 秒 |
| Dimillian/IceCubesApp（SwiftUI） | 409 | 4 条：9pt 固定字号等 | 0.1 秒 |

扫描器只看字面量，看不出卡片套卡片、模板式布局、假数据这类问题，这些在 `kkui-review` 的人工清单里。它也不做类型推断：颜色、字号定义在变量里时追不到。

### 代码图谱（`kklocate`）

`skills/kklocate/kkgraph.js` 是一个零依赖的本地代码图谱，只要 `node`，不用账号、不联网。思路来自 [codegraph](https://github.com/colbymchenry/codegraph)：先建符号索引，让助手一次查询就拿到要找的代码，不用一轮轮 grep 再逐个读文件。

| 命令 | 返回 |
|------|------|
| `explore <名字>` | 定义和带行号的源码、所有引用及其所在函数、它用到的项目内符号、改它的影响面（按层） |
| `explore "<一段文字>"` | 报错、日志、文案、接口路径出现的位置及所在函数 |
| `find <关键词>` | 按名字模糊找符号 |
| `refs` / `callees` / `impact` / `status` / `index` | 单项查询和索引管理 |

做法比 codegraph 轻：正则抽符号（不用 tree-sitter），索引是 `.kkgraph/index.json`（不用 SQLite），引用不入库、查询时用 `git grep` 现查，每次查询前按文件的修改时间和大小增量更新（不常驻进程、不监听文件）。`.kkgraph/` 自带 `.gitignore`，不会进你的 git。代价是不做类型推断：同名方法会列出多个定义，看不到动态派发和反射的调用关系。

实测（本机，node 22）：

| 仓库 | 文件 | 符号 | 首次建索引 | 之后每次查询 |
|------|------|------|-----------|-------------|
| android/nowinandroid（Kotlin + XML 资源） | 419 | 2080 | 约 0.4 秒 | explore 约 0.45 秒，find 约 0.16 秒 |
| excalidraw/excalidraw（TypeScript） | 857 | 11101 | 约 1.3 秒 | explore 约 0.6 秒，find 约 0.2 秒，改一个文件后的查询约 0.2 秒 |

没有做向量语义检索（要嵌入模型和向量库，太重），也没有在插件里打包语言服务器（要用户本机先装好对应的服务器）；装了 Claude Code 官方 LSP 插件时，技能会让助手在已知位置跳定义、查引用时优先用 LSP。

技能里写了各宿主怎么调用它。平台扩展包补充了各平台的定位入口，比如 Android 按资源名、控件 id、页面和 Gradle 模块找，后端按接口路径找处理函数。ultracode 开着时它照常可用。

### 项目初始化（`kkinit`）

`skills/kkinit/kkinit.js` 零依赖，不跑构建。它认得 Gradle 和 Android（多模块、flavor、build-logic 里的约定插件、detekt / ktlint / spotless）、Node、Python、Go、Rust、Flutter / Dart、Swift Package、Xcode、Maven、.NET 和 Makefile，根目录和下一层子目录都看。Makefile 目标和 CI 里跑的测试命令优先，因为那是团队实际在用的。

这些是命令表。其余内容由助手读完代码后写：技能要求它看入口、从头到尾跟一个真实功能、看测试和几次历史修复，再起草五段说明（简介、目录职责和主流程、约定、测试、易踩的坑）。写入前会先给你看草稿。`kkinit.js` 会列出可以参考的线索（各目录文件数、入口、改动最多的文件、最近的修复），并检查草稿里有没有不存在的路径、是不是太长：两段合起来控制在 100 行左右，因为每次会话都会读进去。

写到哪里：

- **正文在 AGENTS.md，CLAUDE.md 用 `@AGENTS.md` 引用它**，每个宿主都只读一遍。
- **你自己写的内容不会丢。** 只改两个标记段。只有 CLAUDE.md 时，它的内容原样搬到 AGENTS.md，因为 omp 和 OpenCode 在同目录有 AGENTS.md 时不读 CLAUDE.md，Codex 从来不读 CLAUDE.md。两个文件都有自己的内容时，各自保留。
- **重跑**会重新生成命令表，说明部分不动，除非助手带来修订稿。识别错的命令用 `--set "Single test=..."` 改，重跑也保留。
- **语言**默认英文，省 token；要给团队看可以让它用中文写。命令表保持英文，因为完成拦截要从里面取测试命令。

比如在 android/nowinandroid 上，命令表里有：

| Purpose | Command |
|------|------|
| Build | `./gradlew :app:assembleDebug` |
| Test | `./gradlew testDemoDebug :lint:test` (from CI) |
| Single test | `./gradlew :app:test<Flavor>DebugUnitTest --tests "*FooTest"`（flavor 由助手补上） |
| Lint | `./gradlew lint spotlessCheck` |
| Device test | `./gradlew connectedCheck` (needs an emulator or device) |

### 完成拦截

铁律 3"没跑命令不说完成"原来只是文字，现在每个宿主里都有 hook 兜底：

- 每次改文件和跑命令后记一笔（PostToolUse），每条新消息开始时清空（UserPromptSubmit）。
- 助手要结束这一轮时（Stop），如果改过代码文件、之后没跑过测试、构建或 lint，就拦一次，让它跑能覆盖这次改动的测试或构建；`kkinit` 记录的命令会注明是整套。被拦后再结束就放行，不会死循环；确实跑不了时，它要在回复里写明没验证和原因。
- 只改文档和图片不拦；什么都没改不出声。认得的命令包括 npm / pnpm / yarn / bun、`node --test`、Gradle、Maven、Go、Cargo、pytest、ruff、mypy、Swift、xcodebuild、Flutter、dotnet、make，以及项目里记录的命令。改的是 shell 脚本时，跑过这个脚本也算。
- ultracode 开着（设置或本条消息的关键词）时不拦，工作流自己交叉验证；强度 `off` 时不拦；设置环境变量 `KNIFELFSKILL_GATE=off` 可以单独关掉。
- 开销：每次改文件或跑命令多启动一次 node，本机约 40 毫秒。
- omp、Cursor 和 OpenCode 里是同一套判断，走它们自己的 hook：结束时发一条拦截消息让助手接着干，每条用户消息最多一次。
- 局限：用 shell 命令（`sed -i`、`cat >`）改的文件看不到；子 agent 跑的测试在 Claude Code 和 OpenCode 里算进来，其他宿主不一定。OpenCode 1 的 `opencode run` 会在拦截消息得到回应前退出，终端界面和服务器模式正常。

### 效果评测

`eval/` 里有一组固定的小任务和评测脚本，装和不装各跑一遍。最近一次对比（2026-12-26，用子 agent，一个模型）共 14 道题。其中 4 道是改规则时没用过的新题，每组每题 3 次：三组验收都是 12/12；先写失败测试 0.14.0 是 12/12，不装是 3/12；业务代码平均 +7.8 行，不装 +11.2 行；每个任务比不装多用约 3000 token 上下文，0.13.0 是约 6600。样本小，也不是真实安装。详细数据和局限见 [eval/README.zh-CN.md](eval/README.zh-CN.md)。

### 七步阶梯

1. 需要做吗？
2. 能删掉或改一行配置解决吗？
3. 仓库里已经有吗？
4. 标准库或平台能做吗？
5. 已装的依赖能做吗？
6. 能写成一眼看懂的一行吗？
7. 都不行，才写最少的新代码。

### 强度

| 强度 | 做法 |
|------|------|
| `lite` | 照用户说的做，更小的方案只提一句让你选 |
| `full` | 默认，完整执行规范 |
| `ultra` | 先质疑需求，任何改动都走澄清 → 计划 → TDD → 验证 |
| `off` | 停用 |

会话内用 `/kk ultra` 这样切换。想一直用某个强度：设置环境变量 `KNIFELFSKILL_LEVEL=lite`，或在项目根目录、用户目录放一个只写一个词的 `.knifelfskill` 文件。环境变量优先，其次是项目里的文件。每个宿主都认这两个设置。

### 子 agent 用什么模型、在哪里跑

两项可选配置，写在 `.knifelfskill` 文件里，一行一个 `键: 值`。不写就和以前一样，也不多占 token。

```
plan: opus
build: sonnet
audit: opus
subagents: window
```

可以自己写，也可以输入 `/kk config plan=opus build=sonnet audit=opus subagents=window`。默认写到 `~/.knifelfskill`，对所有项目生效；项目根目录的 `.knifelfskill` 优先。新开的会话才会读到。

| 键 | 管什么 |
|----|-------|
| `plan` | 写设计说明（`kkclarify`）和计划（`kkplan`）的子 agent。问你问题的仍是主会话 |
| `build` | 落实计划的子 agent（`kksubagent`） |
| `audit` | `/kkreview` 和 `/kkaudit` 的子 agent，以及 `kksubagent`、`/kkpr` 里的审查者 |
| `subagents` | `built-in`（默认）：用宿主自带的子 agent。`window`：每个子 agent 在新的终端窗口里单独跑一个会话，你能看着它干活、也能插话；它的最后一条回复会交回主会话，窗口随后关闭 |
| `terminal` | 只认用户目录里的那份。自动找不到你的终端时，写打开窗口的命令，比如 `kitty` |

- **和 `opusplan` 不一样**：当前会话的模型不变，配了模型的阶段交给用那个模型的子 agent 去做。Claude Code、Codex、Cursor 和 `grok` 的文档里没有让插件切换会话模型的办法；omp 和 OpenCode 2 有，但 KnifelfSkill 没用，这样同一份配置在哪里都是一个意思。没配的阶段和小改动留在当前会话，用当前会话的模型。
- **几个宿主共用一份文件**：在键前面写宿主名，比如 `codex.build: <模型>`（`claude`、`codex`、`omp`、`cursor`、`grok`、`opencode`），只对那个宿主生效，并且优先于不带前缀的那行。
- **窗口开在哪里**：在 tmux 里就开 tmux 窗口；否则 macOS 用 Terminal、iTerm2 或 Ghostty，Linux 用常见终端。Windows 只支持 WSL。新窗口是普通会话，用你平时的权限设置，所以可能会停下来在那里问你。开不了窗口时，助手会说明原因，改用自带的子 agent。
- **ultracode 开着时**：`kksubagent` 照旧让路，配置的模型会转告给工作流里对应的阶段。

| 宿主 | 模型怎么写 | 按阶段选模型 | 新开窗口 |
|------|-----------|-------------|---------|
| Claude Code | `opus`、`sonnet`、`haiku`、`fable`；完整型号只在窗口模式有效，内置模式取它所属的系列 | 支持 | 支持 |
| Codex | 和它的模型列表一致 | 支持 | 支持 |
| omp | `provider/model` | 支持，由插件的 hook 设置 | 支持 |
| Grok Build 命令行 | 和它的模型列表一致 | 支持 | 支持 |
| OpenCode 1 | `provider/model` | 支持，用插件注册的 `kk-plan`、`kk-build`、`kk-audit` 三个 agent | 支持 |
| OpenCode 2 | `provider/model` | 支持 | 支持 |
| Cursor 应用 | 和它的模型列表一致 | 只能把要求转告给助手，没有实测 | 不支持：应用没有命令行 |

### 和 Claude Code 的 ultracode 一起用

ultracode 开着时，Claude Code 会自己规划工作流、派 agent、交叉验证，KnifelfSkill 的流程类功能会和它重复，所以默认让路：

| 关掉 | 保留 |
|------|------|
| 流程技能的强制路由、`kkclarify` 和 `kkplan` 的前置关卡、`kksubagent`、`ultra` 档的完整流程链 | 七步阶梯、测试求精、安全底线、"没跑命令不说完成"，工作流里的每个 agent 也照此执行；平台扩展包照常加载；`kklocate` 照常可用 |

怎么知道 ultracode 开着：Claude Code 没有把 ultracode 的开关传给插件 hook（hook 输入里没有这个字段，也没有对应的环境变量），所以分三层：

1. 会话开始时，hook 读用户设置 `~/.claude/settings.json`、项目设置 `.claude/settings.json` 和 `.claude/settings.local.json` 里的 `"ultracode"`，开着就在注入的规范后面附一句提示。
2. 每条消息提交时，hook 检查用户有没有用 `ultracode` 关键词（反引号里的不算，和 Claude Code 自己的规则一致），用了就附一句本轮让路的提示。
3. 会话中途用 `/effort ultracode` 打开、启动时用 `claude --effort ultracode`、托管设置或 `--settings` 打开的情况 hook 看不到，由核心规范第 7 节让模型根据 Claude Code 自己给出的提示来判断。用户直接说"用工作流做"也按关键词处理，只对那一个任务让路。

动态工作流被关掉时（`"disableWorkflows": true` 或环境变量 `CLAUDE_CODE_DISABLE_WORKFLOWS=1`），ultracode 不起作用，hook 不让路；`"workflowKeywordTriggerEnabled": false` 时关键词不算数。hook 在其他宿主里不做这些检测，免得读到同机 Claude Code 的设置。

怎么改回：会话里说 `/kk full` 恢复全部规则；设置环境变量 `KNIFELFSKILL_ULTRACODE=full` 则始终不让路；关掉 ultracode 后自动恢复原来的强度。其他宿主没有 ultracode，这一节不起作用。

## 安装

### Claude Code

在 Claude Code 里分两次发送：

```
/plugin marketplace add KnifelfStudio/KnifelfSkill
```

```
/plugin install knifelfskill@knifelfskill
```

需要哪个扩展包就再装哪个（扩展包声明了依赖，单独装扩展包时 Claude Code 会把 knifelfskill 一起装上），比如：

```
/plugin install kkandroid@knifelfskill
```

然后开一个新会话。技能的完整名字是 `/knifelfskill:kktdd` 这样，没有重名时可以直接输入 `/kk`、`/kkreview`。小而明确的改动不加载任何技能，核心规范里自带四步流程；更大的任务会自己加载合适的技能，要你来叫的列在[能力](#能力)一节最前面。

需要本机有 `node`（hook 用它读取规范文件）。

### Codex

```bash
codex plugin marketplace add KnifelfStudio/KnifelfSkill
codex plugin add knifelfskill@knifelfskill
codex plugin add kkandroid@knifelfskill   # 按需装扩展包
```

然后运行 `codex`，打开 `/hooks`，审阅并信任 KnifelfSkill 的 hook（SessionStart、UserPromptSubmit、PostToolUse、Stop），再开一个新对话。插件升级改了 hook 脚本后要重新信任一次。Codex 桌面版装完后重启即可。同样需要本机有 `node`。

### omp（Oh My Pi）

```bash
omp plugin marketplace add KnifelfStudio/KnifelfSkill
omp plugin install knifelfskill@knifelfskill
omp plugin install kkandroid@knifelfskill   # 按需装扩展包
```

然后开一个新会话，不用额外设置。已经装过旧版的，用 `omp plugin upgrade` 更新后开新会话。

omp 不读 Claude Code 的 `hooks/hooks.json`，它有自己的 hook 机制：插件里 `hooks/pre/`、`hooks/post/` 下的 JS/TS 模块会被当成 omp 原生 hook 加载，用 `pi.on(事件, 处理函数)` 订阅事件。KnifelfSkill 在 `hooks/post/knifelfskill.js` 里接上这些事件，判断逻辑和其他宿主共用 `hooks/core.js`：

| omp 事件 | 对应 | 做什么 |
|---------|------|-------|
| `session_start` | SessionStart | 规范已经由 `rules/knifelfskill.md`（`alwaysApply: true`）放进系统提示，这里只在强度不是 `full` 时补一句当前强度；`off` 时告诉模型本会话停用 |
| `before_agent_start` | UserPromptSubmit | 开始新一轮记录 |
| `tool_result` | PostToolUse | 记下 `edit`、`write`、`ast_edit` 改的文件和 `bash` 跑的命令；让 `docs/knifelfskill/` 不进 git |
| `agent_end` | Stop | 改了代码没跑验证，就用 `pi.sendMessage(..., { triggerTurn: true })` 发一条拦截消息让助手接着干；每条用户消息最多拦一次，被拦后的那一轮不再拦 |

omp 没有 ultracode，不做让路检测，也不读同机 Claude Code 的设置。hook 由 omp 自己的运行时（bun）执行，不需要另装 `node`；会话记录在 `~/.omp/knifelfskill/`（可用环境变量 `KNIFELFSKILL_DATA` 改）。`KNIFELFSKILL_LEVEL`、`.knifelfskill` 和 `KNIFELFSKILL_GATE=off` 在 omp 里同样有效。

### Cursor（Grok Build）

Cursor 在 2026-11-30 改名 Grok Build，插件格式和 `~/.cursor` 目录的名字没变。应用和它的新命令行 `grok` 要分开装。

**应用。** 把插件放进本地插件目录，然后重启，或运行 **Developer: Reload Window**：

```bash
git clone https://github.com/KnifelfStudio/KnifelfSkill ~/.cursor/plugins/local/knifelfskill
cd ~/.cursor/plugins/local
ln -s knifelfskill/plugins/kkandroid kkandroid   # 按需装扩展包；Windows 上改为复制目录
```

在 **Customize** 里确认能看到 KnifelfSkill 的规则、技能和 hook。更新时在 `knifelfskill` 目录里 `git pull`，再重新加载。Teams 或 Enterprise 套餐也可以由管理员在 Dashboard → Plugins & MCPs → New marketplace → Import from a repository 导入这个仓库。

- 应用默认还会加载你在 Claude Code 里装的插件（Settings → Agents → Third-Party Imports）。两边只装一处，或者关掉这项导入，免得加载两遍。
- 云端 agent 只加载装在账号或团队里的插件，也不运行会话开始的 hook，所以 `lite`、`ultra`、`off` 的设置传不到那里。

**命令行（`grok`）。**

```bash
grok plugin marketplace add KnifelfStudio/KnifelfSkill
grok plugin install knifelfskill --trust
grok plugin install kkandroid --trust   # 按需装扩展包
```

这个命令行不理会会话开始 hook 的输出，所以核心规范随会话里第一次读文件、搜索、改文件或跑命令的结果送到，压缩上下文后再送一次。整轮没用工具的回答拿不到规范。更新用 `grok plugin update`。

两者都需要本机有 `node`。

### OpenCode

OpenCode 2（`@opencode/cli`）：

```bash
opencode plugin add 'github:KnifelfStudio/KnifelfSkill#main'
opencode plugin add 'github:KnifelfStudio/KnifelfSkill#main::path:plugins/kkandroid'   # 按需装扩展包
```

OpenCode 1（`opencode-ai`，1.18.29 或更高）：

```bash
opencode plugin -g 'knifelfskill@git+https://github.com/KnifelfStudio/KnifelfSkill.git'
opencode plugin -g 'kkandroid@git+https://github.com/KnifelfStudio/KnifelfSkill.git#main::path:plugins/kkandroid'   # 按需装扩展包
```

重启 OpenCode。2 版跟着 `#main` 自动更新。1 版一直用下载好的那份，更新时删掉 `~/.cache/opencode/packages/` 里的 `knifelfskill@*` 和扩展包目录，再重启。

`hooks/opencode.js` 是两个版本通用的 OpenCode 插件：把核心规范加进主会话的系统提示，记录改过的文件和跑过的命令，会话空闲时发拦截消息。子 agent 不带规范，它改的文件和跑的测试算在启动它的会话上。`kkpr` 仍然只能由你启动：1 版输入 `/kkpr`，2 版输入 `@kkpr`。只有代码图谱、`kkinit` 和界面扫描器需要 `node`。

### 从 0.10.x（`ks-*` 名字）升级

0.11.0 起所有技能和扩展包去掉第一个横杠，前缀从 `ks` 换成 `kk`：`/ks` 变成 `/kk`，`ks-init` 变成 `kkinit`，`ks-android-compose-perf` 变成 `kkandroid-compose-perf`。`knifelfskill` 本身不改名。按你用的宿主跑下面的命令，再开新会话。没装过的扩展包不用管，装过几个就把扩展包那几行各跑几遍。

Claude Code 会自己把装过的扩展包换成新名字：

```bash
claude plugin marketplace update knifelfskill
claude plugin update knifelfskill@knifelfskill
```

Codex：

```bash
codex plugin remove ks-android@knifelfskill
codex plugin marketplace upgrade knifelfskill
codex plugin add knifelfskill@knifelfskill
codex plugin add kkandroid@knifelfskill
```

然后在 `/hooks` 里重新信任一次 hook。

omp：

```bash
omp plugin uninstall ks-android@knifelfskill
omp plugin marketplace update knifelfskill
omp plugin upgrade
omp plugin install kkandroid@knifelfskill
```

已有的项目不受影响：`ks-init` 写过的标记段照样认得，重跑 `/kkinit` 就会升级；旧的 `.ksgraph/` 索引在下次查询时自动改名；`ksui-ignore` 注释仍然有效。

### 各宿主实测情况（0.11.0，2026-12-24）

| 宿主 | 版本 | 测过的 | 没测的 |
|------|------|-------|-------|
| Claude Code | 2.1.357 | `claude plugin validate` 六个插件都过；装好 0.10.1 的核心、Android 包和界面包后用上面两条命令升级，两个扩展包都自动换成新名字并保持启用 | 没有登录，没跑真实会话 |
| Codex | 0.180.0 | 从 0.10.1 升级核心和 Android 包；`codex debug prompt-input` 里技能都是新名字，AGENTS.md 的内容只出现一次。用 Codex 的环境变量和输入格式（`apply_patch`）手动跑 hook 是在 0.7.0 上做的 | 没有 OpenAI 账号，没跑真实会话，所以没看到 Codex 本身调用 hook |
| omp | 19.8.12 | 从 0.10.1 升级核心和 Android 包；`omp render-system` 里核心规范和 AGENTS.md 的内容都只出现一次，技能都是新名字。用假的模型接口跑了真实会话循环（`eval/omp/run.sh`）：改完不测会被拦一次、助手接着跑了测试；改完就测不拦；被拦后仍不测只拦一次就放行；lite 和 off 的提示都送到了模型 | 没有真实模型账号，模型是脚本化的假接口，没测真模型被拦后的反应 |

0.15.0（2026-12-26）加入 Cursor 和 OpenCode。这几处用的都是按脚本回复的假模型，真实模型被拦后的反应没有测：

| 宿主 | 版本 | 测了什么 | 没测什么 |
|------|------|------|------|
| Cursor 应用 | 2026-12-25 的插件和 hook 文档、`@cursor/sdk` 1.7.0 | 用文档里的输入输出格式跑过 hook 命令；格式和文档、官方发布的 SDK、Cursor 自己的插件对过 | 应用本身没跑：它要桌面环境和账号 |
| Grok Build 命令行 | 1.0.116 | 从市场装核心和界面包；真实会话循环：规范随第一个工具结果送到一次，改完不测拦一次、助手接着跑了测试，改完就测不拦，被拦后仍不测只拦一次 | 登录后的会话；压缩上下文 |
| OpenCode 2 | 2.6.7 | 用上面的命令从 git 地址（本地克隆，发布后也从 GitHub 装过）装核心和界面包；`eval/opencode/run.js`：同样几种拦截情况、子 agent 改代码、`lite` 和 `off`；每次请求规范只有一份，模型看不到 `kkpr` | 登录后的会话 |
| OpenCode 1 | 1.19.6 | 和 OpenCode 2 相同，通过它的服务器驱动 | 登录后的会话、终端界面 |
| Claude Code、Codex、omp | 2.1.358、0.180.0、19.8.14 | 行为没变，重新查过：六个插件都通过 `claude plugin validate`；Codex 能装核心和界面包并列出技能；`eval/omp/run.sh` 五种情况全过 | 登录后的会话 |

0.12.0（2026-12-25）在 Claude Code 2.1.352 的真实会话里跑过：`/kk` 帮助、用文字提到 `kkpr`、把两份界面清单合并的网页审查、写出的计划不进 git。omp 只用脚本调用 hook 模块查了忽略这一步。Codex 没有重新测。

0.12.1（2026-12-25）在 Claude Code 2.1.352 里用 8 句容易混淆的话比过选中的技能，0.12.0 和 0.12.1 各跑一次：执行计划不再自动用 `kksubagent`，给线上表改列名时还会加载 `kkbackend-postgres`，其余六句没有变化。测试时关掉了编辑和子 agent。Codex 和 omp 没有重新测。

0.12.2（2026-12-25）用一个小样例页面比过 `kkandroid-compose-perf` 写出的 Compose 性能计划，0.12.1 跑 5 次、0.12.2 跑 9 次（Claude Code 2.1.352，Opus、Sonnet、Haiku）。没有效果的任务变少：给单一类型列表加常量 `contentType` 从 4/5 降到 0/9，换成 `onPlaced` 从 5/5 降到 0/9；真正逐帧重组的 `contentPadding` 动画，给出修法的从 1/5 升到 9/9。换成没有问题的样例，0.12.2 有 4/4 次不提代码改动，0.12.1 有 2/2 次仍然列了任务。样例不能编译，也没有真机数据。Codex 和 omp 没有重新测。

0.13.0（2026-12-25）核对的是技能里的说法，不是使用效果：依据来自文档、源码和本机运行（PostgreSQL 16、PgBouncer 1.22、React 19.3），见 [evidence/](evidence/README.md)。自检测试和 `claude plugin validate`（Claude Code 2.1.358）通过。没有在任何宿主的登录会话里跑，也没有用 Xcode 或 Android 工程编译过。

0.17.0（2027-01-02）加入分阶段模型和子 agent 窗口，并改了 `kksubagent` 拆分计划的规则。`eval/phases/run.js` 用假模型跑了真实的宿主：Claude Code 2.1.358、Codex 0.180.0、omp 19.9.2、`grok` 1.0.122、OpenCode 1.19.6 和 2.7.0。每个宿主上，自带的子 agent 和 tmux 窗口里的子 agent 用的都是配置的模型，结果都交回来了。`eval/omp/run.sh` 和 `eval/opencode/run.js` 的拦截结果和以前一样。另外让一个真模型当主会话做审查，把注入的规范和配置当文本给它：它自己开了审计窗口，并核对了交回的结果（只跑了一次，窗口里的审查者是脚本）。没试过的：登录后的会话；macOS Terminal、iTerm2、Ghostty 和 Linux 桌面终端的窗口（只测了打开它们的命令）；Cursor 应用。`grok` 里配置和规范一样，随第一个工具结果送到。

拆分规则的测试：真模型按一份 12 个任务的计划派发，子 agent 是脚本，新旧两版各跑 3 次。旧版每个实现者都只拿到一个任务，新版最多是本来就该放在一起的两个。所以这只说明没有变差，不能说明变好了：促成这次改动的情况来自一次真实会话，同一个实现者被反复叫回来处理不相干的问题，新旧两版的测试里都没有重现。

0.18.0（2027-01-02）改了 `kksubagent` 在哪里审查、哪些任务同时做。用一份 12 个任务的计划（一个 Node 小后台）实测：

| | 0.17.0 | 0.18.0 |
|---|---|---|
| 写完的 1880 行审几次 | 13 次（每个任务一次，整体一次） | 3 次 |
| 18 个已知问题（埋了 17 个，1 个是真的）查出几个 | 18（1 轮） | 18、18、18（3 轮） |
| 审查时间合计 | 710 秒 | 203 到 208 秒 |
| 审查用的 token，扣掉每个 agent 的固定开销 | 约 17.4 万 | 6.2 万到 6.6 万 |
| 整个流程到最后一次审查结束（真模型派发，子 agent 是脚本，耗时取真实的四分之一） | 268、280、351 秒 | 157、158 秒 |

只在最后审一次的话，查出 17、17、18 个。真的子 agent 在同一个目录里并行写完 12 个任务，最多同时 4 个：没有冲突，103 个测试全过，用时 406 秒，挨个做合计 702 秒。埋的问题多是违反写明的要求，比较好找；在两个真实项目的提交上，1076 行合起来审和分开审的意见一样多，1650 行和 3056 行合起来审就变少，所以上限定在约 1000 行。整体一起编译的代码（比如单个 Rust crate）仍然一次只有一个实现者。同时开 3 个子 agent 窗口在 tmux 里试过，结果都交回（Claude Code 2.1.358，假模型）。没试过的：登录后的会话；由真的主会话从头到尾派发真的子 agent；Claude Code 以外的宿主。详见 [evidence/core.md](evidence/core.md)。

## 自动生效的原理

核心规范只有一份：`rules/knifelfskill.md`。

- Claude Code 和 Codex：`hooks/hooks.json` 在会话开始、恢复、分叉、清空和压缩上下文时运行 `hooks/hook.js`，它读取这份规范、去掉文件头、加上当前强度，作为会话上下文注入；每条消息提交时检查 ultracode 关键词并开始新一轮记录；改文件、跑命令和结束时用于完成拦截。
- omp：直接把这份规范当成始终生效的规则；`hooks/post/knifelfskill.js` 作为 omp 原生 hook 补强度提示和完成拦截。
- Cursor：直接把这份规范当成始终生效的规则；`hooks/cursor.json` 运行 `hooks/hook.js` 补强度提示和完成拦截。命令行 `grok` 用 `hooks/grok.json`，规范也由它送到。
- OpenCode：`hooks/opencode.js` 在 OpenCode 里运行，把规范加进系统提示，并负责完成拦截。

注入内容控制在约 2000 token 以内，因为 Codex 会把超过约 2500 token 的 hook 输出转存到文件里。

## 目录

```
.claude-plugin/       Claude Code 插件清单和市场（omp 也读这里的市场）
.codex-plugin/        Codex 插件清单
.agents/plugins/      Codex 市场
.cursor-plugin/       Cursor 插件清单和市场
.grok-plugin/         同上，给 Grok Build 命令行
package.json、opencode.js   OpenCode 包和技能注册（每个扩展包各带一份）
hooks/                读配置（settings.js）、注入规范、ultracode 让路、完成拦截、设计说明和计划不进 git（core.js 共用逻辑；hook.js 给 Claude Code、Codex、Cursor 和 grok，post/ 给 omp，opencode.js 给 OpenCode）
rules/knifelfskill.md      核心规范（唯一来源）
skills/               13 个通用技能（kklocate 带 kkgraph.js，kkinit 带 kkinit.js，kksubagent 带 kkwindow.js）
eval/                 效果评测：任务、脚本和结果
plugins/kk*/          4 个平台扩展包和界面扩展包 kkui，每个都是独立插件，共 21 个技能（kkui-review 带 kkui.js）
evidence/             技能里每条技术说法的依据
licenses/             第三方许可全文
tests/                自检测试
```

## 开发

```bash
node --test tests/*.test.js
claude plugin validate .
node eval/run.js claude --runs 2   # 可选：效果评测，需要已登录的 Claude Code
bash eval/omp/run.sh               # 可选：在 omp 里用假模型检查 hook，需要 omp 和 bun
node eval/opencode/run.js <opencode>  # 可选：在 OpenCode 1 或 2 里做同样的检查
node eval/phases/run.js <宿主> <可执行文件>  # 可选：在一个宿主里检查分阶段模型和子 agent 窗口，需要 tmux
```

测试只有一个文件：一张表覆盖 hook 的所有强度来源组合，两张表覆盖配置文件和各宿主由此收到的提示，用替身宿主把子 agent 窗口从打开到交回结果走一遍，一张表覆盖完成拦截的各种动作顺序，Cursor、Grok Build 和 OpenCode 适配各走一遍事件顺序，一张表覆盖设计说明和计划怎样不进 git，一张表覆盖 kkinit 对各类项目的识别，一张表覆盖 AGENTS.md / CLAUDE.md 的各种初始状态（用户自己写的内容一个字都不能丢），一张表覆盖 kkgraph 对各语言的符号抽取，一个用例在临时仓库里跑通 kkgraph 的查询和增量更新，一张表覆盖 kkui 在 Web、Compose、XML、SwiftUI 上该报和不该报的写法，另外检查规范长度、技能命名、规范和技能之间的路由是否对得上、`/kk` 帮助是否列全技能、参数提示，以及各宿主清单的名字和版本是否一致。改了技能名或加了技能，测试会提醒你同步更新核心规范和帮助。

发版时同时改所有插件清单、市场和 `skills/kk/SKILL.md` 帮助一节里的版本号，测试会检查它们一致。

## 新增扩展包

1. 复制 `plugins/kkandroid` 为 `plugins/kk<平台>`，改各清单（`.claude-plugin`、`.codex-plugin`、`.cursor-plugin`、`package.json`）里的名字和描述。`opencode.js` 不用动。
2. 写入口技能 `skills/kk<平台>/SKILL.md`，专项技能放在同级目录，并在入口技能的表格里列出每个专项技能。
3. 在 `.claude-plugin`、`.agents/plugins`、`.cursor-plugin`、`.grok-plugin` 的 `marketplace.json` 里各加一条。
4. 在 `rules/knifelfskill.md` 的扩展包那一行加上入口技能的名字。
5. 每条技术说法都要有文档、源码或实际运行作依据，并在 `evidence/` 里加一行；只在某个库或版本成立的，在技能里写明是哪个。上游技能只能说明一句话的出处，不能证明它是对的。
6. 提炼了别人的内容就在技能末尾注明出处，并更新 `THIRD_PARTY_NOTICES.md`。

除了第 5 步，漏了哪一步 `node --test` 都会报出来。

## 致谢

扩展包各来源的版权和许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

KnifelfSkill 的思路来自两个 MIT 许可的项目，文字为重新编写：

- [Superpowers](https://github.com/obra/superpowers)（Jesse Vincent）：技能驱动的开发流程、铁律和借口清单、子 agent 实现加审查。
- [Ponytail](https://github.com/DietrichGebert/ponytail)（Dietrich Gebert）：精简阶梯、强度档位、只读审查和审计、`shortcut:` 技术债约定。

`kklocate` 的代码图谱借鉴了 [codegraph](https://github.com/colbymchenry/codegraph)（Colby McHenry，MIT）的思路，代码为重新编写。

## 许可

MIT
