# KnifelfSkill

KnifelfSkill 是一套给 AI 编程助手用的通用开发规范插件，会话开始时自动生效。它把两类长处合在一起：

- **流程纪律**：动手前先澄清需求、写计划，先写失败测试，先找根因再修，说"完成"前必须跑命令看到输出。
- **精简原则**：写代码前走七步阶梯，能不写就不写；测试求精不求多；精简时绝不砍校验、错误处理和安全相关代码。

支持 Claude Code、Codex 和 omp（Oh My Pi）。

## 能力

| 技能 | 做什么 |
|------|-------|
| 核心规范（自动注入） | 技能路由、七步阶梯、四条铁律和借口清单、测试求精、安全底线、强度档位 |
| `ks-clarify` | 需求澄清：一次问一个问题，给方案和推荐，确认设计后才写代码 |
| `ks-plan` | 写计划：拆成几分钟能做完的小任务，写清文件、失败测试和验证命令 |
| `ks-tdd` | 测试驱动开发：红 → 绿 → 整理，用表驱动的少量测试覆盖尽量多的边界 |
| `ks-debug` | 系统化调试：四步找根因，三次修不好就停下来质疑设计 |
| `ks-locate` | 快速定位代码：本地代码图谱一次查出定义、源码、引用和影响面，再按定位阶梯补搜 |
| `ks-subagent` | 子 agent 实现加独立审查：每个任务一个实现者、一个审查者 |
| `ks-verify` | 完成前验证：没跑命令、没看到输出，不说完成 |
| `ks-review` | 只读审查一次改动，重点挑出多余代码 |
| `ks-audit` | 只读审计整个仓库，找 bug、风险和过度设计 |
| `ks-debt` | 汇总代码里的 `shortcut:` 注释，生成技术债清单 |
| `ks-pr` | 从任务做到 PR，并循环审查修复（只在点名 `/ks-pr` 时运行） |
| `ks` | 切换强度（lite / full / ultra / off）和查看帮助 |

### 平台扩展包

通用技能管流程，扩展包装的是各平台上模型容易做错、需要专门知识的地方。每个扩展包都提炼自该平台知名的开源技能仓库，用中文重写并接入 KnifelfSkill 的流程。每个包有一个入口技能，在对应项目里自动加载，再按情况转到专项技能。

| 扩展包 | 专项技能 | 提炼自 |
|-------|---------|-------|
| `ks-android` | 测试体系（`ks-android-testing`）、Compose 性能（`ks-android-compose-perf`）、ANR 审计与堆栈诊断（`ks-android-anr`）、R8 规则（`ks-android-r8`）、Intent/权限/JNI 安全（`ks-android-security`）、全面屏/大屏/AGP 9/XML 迁 Compose/Navigation 3（`ks-android-modernize`） | Google 官方 [android/skills](https://github.com/android/skills) |
| `ks-frontend` | React/Next.js 性能（`ks-frontend-react-perf`）、界面质量审查（`ks-frontend-ui-review`）、组件组合模式（`ks-frontend-components`） | Vercel 的 [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) |
| `ks-backend` | PostgreSQL 最佳实践（`ks-backend-postgres`）、接口/错误/鉴权/零停机迁移（`ks-backend-api`） | [supabase/agent-skills](https://github.com/supabase/agent-skills)、[wshobson/agents](https://github.com/wshobson/agents) |
| `ks-ios` | SwiftUI（`ks-ios-swiftui`）、可访问性与窗口适配（`ks-ios-design`）、Swift 并发（`ks-ios-concurrency`） | [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill)、[AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill)、[AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) |

扩展包是同一个市场里的独立插件，先装 `knifelfskill`，再装你需要的扩展包，安装命令见下面各宿主。原仓库里更专门的领域（比如 Wear OS、车载、端侧 AI、Supabase 平台功能）没有提炼，入口技能会在遇到时建议安装官方技能。

### 代码图谱（`ks-locate`）

`skills/ks-locate/ksgraph.js` 是一个零依赖的本地代码图谱，只要 `node`，不用账号、不联网。思路来自 [codegraph](https://github.com/colbymchenry/codegraph)：先建符号索引，让助手一次查询就拿到要找的代码，不用一轮轮 grep 再逐个读文件。

| 命令 | 返回 |
|------|------|
| `explore <名字>` | 定义和带行号的源码、所有引用及其所在函数、它用到的项目内符号、改它的影响面（按层） |
| `explore "<一段文字>"` | 报错、日志、文案、接口路径出现的位置及所在函数 |
| `find <关键词>` | 按名字模糊找符号 |
| `refs` / `callees` / `impact` / `status` / `index` | 单项查询和索引管理 |

做法比 codegraph 轻：正则抽符号（不用 tree-sitter），索引是 `.ksgraph/index.json`（不用 SQLite），引用不入库、查询时用 `git grep` 现查，每次查询前按文件的修改时间和大小增量更新（不常驻进程、不监听文件）。`.ksgraph/` 自带 `.gitignore`，不会进你的 git。代价是不做类型推断：同名方法会列出多个定义，看不到动态派发和反射的调用关系。

实测（本机，node 22）：

| 仓库 | 文件 | 符号 | 首次建索引 | 之后每次查询 |
|------|------|------|-----------|-------------|
| android/nowinandroid（Kotlin + XML 资源） | 419 | 2080 | 约 0.4 秒 | explore 约 0.45 秒，find 约 0.16 秒 |
| excalidraw/excalidraw（TypeScript） | 857 | 11101 | 约 1.3 秒 | explore 约 0.6 秒，find 约 0.2 秒，改一个文件后的查询约 0.2 秒 |

没有做向量语义检索（要嵌入模型和向量库，太重），也没有在插件里打包语言服务器（要用户本机先装好对应的服务器）；装了 Claude Code 官方 LSP 插件时，技能会让助手在已知位置跳定义、查引用时优先用 LSP。

技能里写了怎么在 Claude Code、Codex、omp 里调用它。平台扩展包补充了各平台的定位入口，比如 Android 按资源名、控件 id、页面和 Gradle 模块找，后端按接口路径找处理函数。ultracode 开着时它照常可用。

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

会话内用 `/ks ultra` 这样切换。想一直用某个强度：设置环境变量 `KNIFELFSKILL_LEVEL=lite`，或在项目根目录放一个只写一个词的 `.knifelfskill` 文件。环境变量优先。这两个设置只对 Claude Code 和 Codex 有效，omp 里请在会话中切换。

### 和 Claude Code 的 ultracode 一起用

ultracode 开着时，Claude Code 会自己规划工作流、派 agent、交叉验证，KnifelfSkill 的流程类功能会和它重复，所以默认让路：

| 关掉 | 保留 |
|------|------|
| 流程技能的强制路由、`ks-clarify` 和 `ks-plan` 的前置关卡、`ks-subagent`、`ultra` 档的完整流程链 | 七步阶梯、测试求精、安全底线、"没跑命令不说完成"，工作流里的每个 agent 也照此执行；平台扩展包照常加载；`ks-locate` 照常可用 |

怎么知道 ultracode 开着：Claude Code 没有把 ultracode 的开关传给插件 hook（hook 输入里没有这个字段，也没有对应的环境变量），所以分三层：

1. 会话开始时，hook 读用户设置 `~/.claude/settings.json`、项目设置 `.claude/settings.json` 和 `.claude/settings.local.json` 里的 `"ultracode"`，开着就在注入的规范后面附一句提示。
2. 每条消息提交时，hook 检查用户有没有用 `ultracode` 关键词（反引号里的不算，和 Claude Code 自己的规则一致），用了就附一句本轮让路的提示。
3. 会话中途用 `/effort ultracode` 打开、启动时用 `claude --effort ultracode`、托管设置或 `--settings` 打开的情况 hook 看不到，由核心规范第 7 节让模型根据 Claude Code 自己给出的提示来判断。用户直接说"用工作流做"也按关键词处理，只对那一个任务让路。

动态工作流被关掉时（`"disableWorkflows": true` 或环境变量 `CLAUDE_CODE_DISABLE_WORKFLOWS=1`），ultracode 不起作用，hook 不让路；`"workflowKeywordTriggerEnabled": false` 时关键词不算数。hook 在 Codex 里不做这些检测，免得读到同机 Claude Code 的设置。

怎么改回：会话里说 `/ks full` 恢复全部规则；设置环境变量 `KNIFELFSKILL_ULTRACODE=full` 则始终不让路；关掉 ultracode 后自动恢复原来的强度。Codex 和 omp 没有 ultracode，这一节不起作用。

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
/plugin install ks-android@knifelfskill
```

然后开一个新会话。技能的完整名字是 `/knifelfskill:ks-tdd` 这样，没有重名时可以直接输入 `/ks`、`/ks-review`。平时不用手动调用，核心规范会让助手在合适的时候自己加载。

需要本机有 `node`（hook 用它读取规范文件）。

### Codex

```bash
codex plugin marketplace add KnifelfStudio/KnifelfSkill
codex plugin add knifelfskill@knifelfskill
codex plugin add ks-android@knifelfskill   # 按需装扩展包
```

然后运行 `codex`，打开 `/hooks`，审阅并信任 KnifelfSkill 的 SessionStart hook，再开一个新对话。Codex 桌面版装完后重启即可。同样需要本机有 `node`。

### omp（Oh My Pi）

```bash
omp plugin marketplace add KnifelfStudio/KnifelfSkill
omp plugin install knifelfskill@knifelfskill
omp plugin install ks-android@knifelfskill   # 按需装扩展包
```

然后开一个新会话。omp 读取 Claude 格式的插件市场，加载 `skills/`，并把带 `alwaysApply: true` 的 `rules/knifelfskill.md` 直接放进系统提示，所以 omp 不需要 hook，也不需要 `node`。

## 自动生效的原理

核心规范只有一份：`rules/knifelfskill.md`。

- Claude Code 和 Codex：`hooks/hooks.json` 在会话开始、恢复、分叉、清空和压缩上下文时运行 `hooks/hook.js`，它读取这份规范、去掉文件头、加上当前强度，作为会话上下文注入；每条消息提交时它只检查 ultracode 关键词。
- omp：直接把这份规范当成始终生效的规则。

注入内容控制在约 2000 token 以内，因为 Codex 会把超过约 2500 token 的 hook 输出转存到文件里。

## 目录

```
.claude-plugin/       Claude Code 插件清单和市场（omp 也读这里的市场）
.codex-plugin/        Codex 插件清单
.agents/plugins/      Codex 市场
hooks/                SessionStart 和 UserPromptSubmit hook
rules/knifelfskill.md      核心规范（唯一来源）
skills/               12 个通用技能（ks-locate 里带 ksgraph.js）
plugins/ks-*/         4 个平台扩展包，每个都是独立插件，共 18 个技能
licenses/             第三方许可全文
tests/                自检测试
```

## 开发

```bash
node --test
claude plugin validate .
```

测试只有一个文件：一张表覆盖 hook 的所有强度来源组合，一张表覆盖 ksgraph 对各语言的符号抽取，一个用例在临时仓库里跑通 ksgraph 的查询和增量更新，另外检查规范长度、技能命名、规范和技能之间的路由是否对得上、各宿主清单的名字和版本是否一致。改了技能名或加了技能，测试会提醒你同步更新核心规范。

发版时同时改所有插件清单和市场里的版本号，测试会检查它们一致。

## 新增扩展包

1. 复制 `plugins/ks-android` 为 `plugins/ks-<平台>`，改两份清单里的名字和描述。
2. 写入口技能 `skills/ks-<平台>/SKILL.md`，专项技能放在同级目录，并在入口技能的表格里列出每个专项技能。
3. 在 `.claude-plugin/marketplace.json` 和 `.agents/plugins/marketplace.json` 里各加一条。
4. 在 `rules/knifelfskill.md` 的扩展包那一行加上入口技能的名字。
5. 提炼了别人的内容就在技能末尾注明出处，并更新 `THIRD_PARTY_NOTICES.md`。

漏了哪一步，`node --test` 都会报出来。

## 致谢

扩展包各来源的版权和许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

KnifelfSkill 的思路来自两个 MIT 许可的项目，文字为重新编写：

- [Superpowers](https://github.com/obra/superpowers)（Jesse Vincent）：技能驱动的开发流程、铁律和借口清单、子 agent 实现加审查。
- [Ponytail](https://github.com/DietrichGebert/ponytail)（Dietrich Gebert）：精简阶梯、强度档位、只读审查和审计、`shortcut:` 技术债约定。

`ks-locate` 的代码图谱借鉴了 [codegraph](https://github.com/colbymchenry/codegraph)（Colby McHenry，MIT）的思路，代码为重新编写。

## 许可

MIT
