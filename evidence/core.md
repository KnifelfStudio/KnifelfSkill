# core 依据清单

查证日期：2026-12-25。结论的含义见 [README.md](README.md)。

## core rules / kk

| 说法 | 结论 | 依据 |
|------|------|------|
| 技能路由、七步阶梯、四条铁律、强度档位、测试求精 | 约定，不是事实 | 本项目的流程选择，思路来自 Superpowers 和 Ponytail |
| 小改动不加载技能，按核心规范里的四步做（0.14.0） | 属实（实测，样本小） | 2026-12-26 评测：33 次都没加载技能，验收和先写失败测试都是 33/33；比不装多出的上下文从约 6600 降到约 3000 token（4 道新题）。见 eval/README |
| 先看现在哪些能用、修到报告的问题为止、新功能也先写测试 | 属实（实测，样本小） | 同上：0.13.0 有 3 次改坏原有行为，中间版本有一次修复涨到 45 行，跨文件功能 3 次有 2 次没先写测试；改后没再出现 |
| 干活时只跑改到的模块和直接调用方，整套测试一次请求最多跑一次，放在最后 | 属实（一个项目的真实会话，另有小样本对比） | 2026-12-27 在一个 816 项测试的 Rust 项目里用 0.14.0，计划写成每个任务后跑整套：81 分钟里跑了 15 次、约 40 分钟，11 次全过；4 次失败都在改到的那个顶层模块里，跑整个模块就能查到。同一份设计重写计划各 3 次：0.15.0 安排 4 次整套，改后 1 次 |
| 不能只跑新加的那个测试 | 属实（同一次会话） | 新页面把旧的检测项挤出一屏，只跑新文件的过滤词时全过，旧测试在同一个顶层模块的另一个文件里 |
| 最后那次整套不能省 | 属实（另一次会话） | 2026-12-26 同一项目改配置的写法，跑了 153 项相关测试都过，整套查出 3 项失败，在没有列进范围的模块里 |
| 没改到测试覆盖的内容就不重跑（文档、版本号、合并同一棵树、别的平台的打包脚本） | 约定，有实例 | 同一批会话：合并后代码树一字不差又跑一次整套（131 秒），只改 Linux 打包脚本时在 macOS 上跑整套（127 秒），都没有查出东西 |
| 整套超过一分钟才考虑省 | 约定，不是事实 | 流程选择，没有实测过阈值 |
| 用不了 ultracode 的环境不注入第 7 节；lite、ultra 的含义只在设了时注入 | 属实 | 本仓库自测 |
| 给修法前先看项目用的库和版本（新加的"先有证据"规则） | 分库或版本，已补 | 本次按你的要求加入；整份规范仍低于 Codex 的 2500 token 上限（测试把关） |
| Claude Code 以外的宿主没有 ultracode | 属实 | codex、omp、OpenCode（v1.19.6、dev d348fa40）和 grok-build（2bdd1d6a）源码中没有这个开关；Cursor 的 hook 文档里没有 |
| ultracode 可由 /effort、--effort、设置项、关键词打开；关键词放进反引号不算 | 属实 | code.claude.com workflows、model-config |
| 关掉 dynamic workflows 后 ultracode 失效；workflowKeywordTriggerEnabled=false 时关键词不算 | 属实 | code.claude.com workflows、settings-reference |
| hook 输入里看不到 ultracode 状态 | 属实 | code.claude.com hooks：effort 字段只有 low 到 max |

## kktdd

| 说法 | 结论 | 依据 |
|------|------|------|
| 先写失败测试、红绿整理、写了实现就删掉重来 | 约定，不是事实 | 流程选择 |
| "没有测试框架就用语言自带的：pytest、JUnit" | 有误，已改 | pytest 和 JUnit 都是第三方库。改成 node:test、unittest、go test、cargo test、Swift Testing；JVM 没有自带的，要用就说明是新依赖 |
| "写个测试只要半分钟"、"后补的测试什么也证明不了" | 没依据，已删或改口 | 没有依据的数字和断言，已改口 |

## kkdebug

| 说法 | 结论 | 依据 |
|------|------|------|
| 四步找根因、三次失败就停 | 约定，不是事实 | 流程选择 |
| "把相关库的文档读完" | 分库或版本，已补 | 同一现象换个库或版本修法就不同，补上先查项目实际解析到的库和版本，再读那一版的文档或源码 |
| "流程比乱试更快"、"多半是设计问题"、"花两分钟确认" | 没依据，已删或改口 | 没有依据，已删或改口 |

## kkverify

| 说法 | 结论 | 依据 |
|------|------|------|
| 没跑命令不说完成；证据对照表 | 约定，不是事实 | 流程选择 |
| 改了代码没跑测试就想结束时拦一次 | 属实 | 本仓库自测（完成拦截的动作序列表） |
| 改了 shell 脚本、之后跑过这个脚本，就算验证过；`bash -n` 只查语法，不算 | 属实 | 2026-12-27 真实会话里误拦过一次（改了冒烟脚本，已经在虚拟机里跑它）；用当时的命令重放，改前拦、改后不拦。本仓库自测覆盖 |
| "跑一下只要几秒" | 没依据，已删或改口 | 没有依据，已删 |

## kkclarify / kkplan / kksubagent

| 说法 | 结论 | 依据 |
|------|------|------|
| 一次问一个问题、方案对比、任务拆分、独立审查 | 约定，不是事实 | 流程选择 |
| hook 把 docs/knifelfskill/ 加进 .git/info/exclude；.gitignore 里写 ! 可以改回 | 属实 | 本仓库自测 |
| "确认只要几秒" | 没依据，已删或改口 | 没有依据，已改口 |
| 计划里的接口、配置和命令 | 分库或版本，已补 | 补上：按项目解析到的版本查过再写，查不了要标明 |
| "Codex 要先开启 multi-agent 才有子 agent" | 有误，已改 | codex features/src/lib.rs：multi_agent 默认开启 |

## kkreview / kkaudit

| 说法 | 结论 | 依据 |
|------|------|------|
| 审查顺序、分级、报告格式 | 约定，不是事实 | 流程选择 |
| 对库或平台行为下结论 | 分库或版本，已补 | 补上：按项目用的版本核对，查不了就在问题里说明 |

## kkpr

| 说法 | 结论 | 依据 |
|------|------|------|
| "gh pr view --comments 能读到未处理意见" | 有误，已改 | gh 源码 pr/view：只含会话评论和 review 总评，不含代码行上的评论。补上读取行内评论的接口 |
| 最多五轮、不合并、先征得同意 | 约定，不是事实 | 流程选择 |

## kkdebt

| 说法 | 结论 | 依据 |
|------|------|------|
| "跳过 .git 和被忽略的文件"（用 git grep） | 有误，已改 | 实测：git grep 还会漏掉未跟踪的新文件。命令加上 --untracked |

## kkinit

| 说法 | 结论 | 依据 |
|------|------|------|
| Claude Code 通过 @AGENTS.md 引用读一次 | 属实 | code.claude.com memory |
| Codex 默认不读 CLAUDE.md | 属实 | codex config_toml.rs：后备文件名默认是空表 |
| 同一目录有 AGENTS.md 时 omp 不再读 CLAUDE.md | 属实 | omp docs/context-files.md：每层目录只取一个文件；上一版装机时实测过 |
| --target CLAUDE.local.md | 分库或版本，已补 | Claude Code 2.1.277 起会直接读 AGENTS.md，但有 CLAUDE.local.md 时默认就不读了，补上提醒 |
| 重跑不丢用户文字、检查路径和长度 | 属实 | 本仓库自测 |

## kklocate

| 说法 | 结论 | 依据 |
|------|------|------|
| 建索引约一秒每千文件 | 属实 | 实测：nowinandroid 419 个文件 0.22 s，excalidraw 858 个文件 0.65 s |
| 超过 1 MB 和压缩成一行的文件不建索引；支持的语言列表；引用用 git grep | 属实 | kkgraph.js 源码 |
| "再不行就用 Grep、Glob 工具" | 有误，已改 | code.claude.com tools-reference：macOS、Linux 上默认没有这两个工具，改成按宿主有什么用什么 |
| Glob 没有忽略大小写的参数 | 属实 | code.claude.com tools-reference |
| 装了语言服务器插件才有 LSP | 属实 | code.claude.com tools-reference |

## README 和 hook

| 说法 | 结论 | 依据 |
|------|------|------|
| SessionStart 的 startup、resume、clear、compact、fork；Stop 的 stop_hook_active | 属实 | code.claude.com hooks |
| Codex 把超过约 2500 token 的 hook 输出写到文件 | 属实 | codex hooks/src/output_spill.rs |
| omp 读 hooks/pre 和 hooks/post，用 pi.on 订阅 | 属实 | omp docs/hooks.md、discovery/claude-plugins.ts |

## Cursor 和 Grok Build（0.15.0，2026-12-26 查证）

文档在 docs.grok.com/build/agents-window，读取的是 2026-12-25 的版本；源码指 npm 包 `@cursor/sdk` 1.7.0 和 xai-org/grok-build 2bdd1d6a。应用没有实际跑过。

| 说法 | 结论 | 依据 |
|------|------|------|
| Cursor 改名 Grok Build，`.cursor-plugin`、`~/.cursor` 名字没变 | 属实 | docs.grok.com 的插件页和改名公告（2026-11-30） |
| 插件清单的 skills、rules、hooks 字段；rules 里 alwaysApply 始终生效 | 属实 | 插件参考页；官方示例仓库 cursor/plugins 3f7f415a |
| sessionStart 用 additional_context 加内容；stop 用 followup_message 让助手继续，自动作为下一条用户消息发出；loop_limit 默认 5 | 属实 | hook 文档；cursor/plugins 的 ralph-loop 用的是同一写法 |
| 改文件和跑命令在 hook 里叫 Write 和 Shell | 属实 | hook 文档的匹配值；SDK 把 Edit 和 Write 都对应到 Write |
| 应用默认会加载 Claude Code 里装的插件 | 属实 | 第三方 hook 页；SDK 源码 |
| 云端 agent 不运行 sessionStart，只加载账号和团队装的插件 | 属实 | hook 文档的云端表格；插件页 |
| 本地插件放 `~/.cursor/plugins/local`，符号链接只有指向该目录内部才加载 | 属实 | 插件页；没有实际安装过 |
| 斜杠调用技能；AGENTS.md 会加载；子 agent 用 Task 工具 | 属实 | 技能和规则文档；SDK 源码；cursor/plugins |
| 命令行 grok 先读 `.grok-plugin`，再读 `.claude-plugin`；只有 plugin.json 时市场只剩一个插件 | 属实 | grok-build 的 manifest.rs、marketplace/index.rs；grok 1.0.116 实测 |
| grok 不用 SessionStart 和 UserPromptSubmit 的输出；PostToolUse 的 additionalContext 会到模型，上限 1 万字符 | 属实 | 用户手册 10-hooks；实测 |
| grok 的工具名是 write、search_replace、run_terminal_command、spawn_subagent | 属实 | 实测的 hook 输入和模型请求；用户手册 16-subagents |
| 改完不测拦一次，测过不拦，不会循环 | 属实 | grok 1.0.116 接假模型实测 |

## OpenCode（0.15.0，2026-12-26 查证）

源码和文档：1 版 v1.19.6（f4e363c），2 版 dev d348fa40；实测用 opencode-ai 1.19.6 和 @opencode/cli 2.6.7。

| 说法 | 结论 | 依据 |
|------|------|------|
| 同一个文件导出 id、server、setup 可以同时给两版用；1 版从 1.18.29 起支持 | 分库或版本，已补 | 2 版文档 build/plugins/migrate-v1；1 版的插件加载源码；两版实测 |
| 1 版用 config、chat.message、tool.execute.after、session.idle；2 版用 skill.transform、session.hook、tool.hook、experimental.idle | 分库或版本，已补 | 两版插件文档和类型定义；实测。experimental 开头的接口以后可能改 |
| 1 版不认 disable-model-invocation，要用 permission.skill 的 deny 藏起来；2 版用 autoinvoke: false | 分库或版本，已补 | 两版技能源码；实测模型看不到 kkpr |
| 技能在 1 版用 `/名字`、2 版用 `@名字` 调用；子 agent 工具 1 版叫 task、2 版叫 subagent | 分库或版本，已补 | 两版文档；实测请求里的工具名 |
| 有 AGENTS.md 时不读同目录的 CLAUDE.md | 属实 | 1 版 session/instruction.ts；2 版 instruction-discovery.ts |
| 从 git 仓库和子目录安装；2 版跟着分支自动更新，1 版不会 | 分库或版本，已补 | 2 版 plugins 文档；两版都用本地 git 仓库实测安装和更新。推送前没有从 GitHub 装过 |
| 1 版的 `opencode run` 等不到拦截后的回应就退出 | 属实 | 1.19.6 实测；服务器模式正常 |
| 子 agent 改的代码算在主会话上，拦的是主会话 | 属实 | 两版 `eval/opencode/run.js` 的 subagent-edits |
| 代码图谱的文件数和符号数 | 属实 | 重测 nowinandroid 419 / 2080，excalidraw 858 / 11114，和表里基本一致 |
| 扫描器的命中数：40、25、2、4 | 属实 | 重测结果相同 |
| 评测数字 8.3 对 15.5、8/8 对 2/8 | 属实 | eval/results 原始记录重新汇总；样本小，README 已写明 |
