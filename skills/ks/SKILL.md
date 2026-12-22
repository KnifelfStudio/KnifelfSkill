---
name: ks
description: KnifelfSkill 的强度切换和帮助。用户说 /ks lite、full、ultra、off 或 help，或问"KnifelfSkill 有哪些能力""怎么切换强度""关掉 KnifelfSkill"时使用。Use for switching KnifelfSkill level (lite, full, ultra, off) or showing help.
argument-hint: "[lite|full|ultra|off|help]"
---

# KnifelfSkill 强度与帮助

## 切换强度

参数是 `lite`、`full`、`ultra`、`off` 之一：从现在起本会话按这个强度工作，回一句话确认，比如"已切到 ultra：会先质疑需求，再走完整流程"。

| 强度 | 做法 |
|------|------|
| `lite` | 照用户说的做，更小的方案用一句话提出让用户选。只有非琐碎的逻辑才走 TDD 和计划。 |
| `full` | 默认。完整执行 KnifelfSkill 规范。 |
| `ultra` | 先质疑需求，撑不住的部分先反驳；任何改动都走 ks-clarify → ks-plan → ks-tdd → ks-verify。 |
| `off` | 本会话停用 KnifelfSkill，按你的默认方式工作，直到用户再次切换。 |

铁律和安全底线在 `lite` 下照样生效，只有 `off` 才不管。

**和 ultracode 的关系**：Claude Code 的 ultracode 开着时，KnifelfSkill 按核心规范第 7 节让路（关掉流程技能的强制路由、澄清和计划的前置关卡、`ks-subagent` 和 ultra 档的流程链，保留七步阶梯、测试求精、安全底线、"没跑命令不说完成"和平台扩展包）。用户在 ultracode 下说 `/ks full`，表示本会话要恢复全部规则；想一直不让路就设置环境变量 `KNIFELFSKILL_ULTRACODE=full`。

会话内切换在上下文压缩或新会话后会恢复默认。用户想一直用某个强度，告诉他两种办法（由用户自己选，不要擅自写文件）：

- 设置环境变量 `KNIFELFSKILL_LEVEL=lite`（对所有项目生效）。
- 在项目根目录放一个 `.knifelfskill` 文件，内容只写一个词，比如 `ultra`（只对这个项目生效）。

环境变量优先于文件。omp 不读这两个设置，在 omp 里请在会话中用 `/ks <强度>` 切换。

## 帮助

参数是 `help` 或没有参数：列出下面的表，并说明当前强度。

| 技能 | 什么时候用 |
|------|-----------|
| `ks-clarify` | 新功能、需求模糊，写代码前先澄清 |
| `ks-plan` | 需求清楚的多步任务，拆成小任务 |
| `ks-tdd` | 写任何新逻辑或修 bug |
| `ks-debug` | 报错、测试失败、行为不对 |
| `ks-locate` | 找代码在哪、谁调用它、改它影响哪里 |
| `ks-init` | 记录项目的构建、测试、lint 命令和模块结构 |
| `ks-subagent` | 按计划用子 agent 实现并独立审查 |
| `ks-verify` | 说"完成"之前跑命令验证 |
| `ks-review` | 只读审查一次改动 |
| `ks-audit` | 只读审计整个仓库 |
| `ks-debt` | 列出所有 `shortcut:` 技术债 |
| `ks-pr` | 从任务做到 PR（只在点名时运行） |

平台扩展包（单独安装，装了才有）：

| 技能 | 什么时候用 |
|------|-----------|
| `ks-frontend` | Web 前端项目 |
| `ks-backend` | 服务端、API、数据库 |
| `ks-android` | Android 项目 |
| `ks-ios` | iOS 和 Apple 平台项目 |
| `ks-ui` | 写或审查界面（Web、Android、iOS），去 AI 味、定风格 |

列帮助时说明哪些扩展包已经装了（看你能用的技能列表里有没有它们）。
