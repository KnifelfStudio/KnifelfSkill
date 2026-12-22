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
| `ks-subagent` | 子 agent 实现加独立审查：每个任务一个实现者、一个审查者 |
| `ks-verify` | 完成前验证：没跑命令、没看到输出，不说完成 |
| `ks-review` | 只读审查一次改动，重点挑出多余代码 |
| `ks-audit` | 只读审计整个仓库，找 bug、风险和过度设计 |
| `ks-debt` | 汇总代码里的 `shortcut:` 注释，生成技术债清单 |
| `ks-pr` | 从任务做到 PR，并循环审查修复（只在点名 `/ks-pr` 时运行） |
| `ks` | 切换强度（lite / full / ultra / off）和查看帮助 |

### 平台扩展包

通用技能之外，可以按需再装平台扩展包。扩展包只补充平台做法（用什么测试工具、跑什么验证命令、调试看哪里、审查多看什么、平台的安全底线），流程仍走通用技能。核心规范知道这四个包，装了的话助手会在对应项目里自动一起加载。

| 扩展包 | 适用 |
|-------|------|
| `ks-frontend` | Web 前端：组件测试、可访问性、性能、前端安全 |
| `ks-backend` | 服务端：接口契约、事务与幂等、N+1、服务端安全 |
| `ks-android` | Android：Kotlin、Jetpack、Gradle、生命周期、主线程 |
| `ks-ios` | iOS：Swift、SwiftUI、XCTest、并发、内存 |

扩展包是同一个市场里的独立插件，先装 `knifelfskill`，再装你需要的扩展包，安装命令见下面各宿主。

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

## 安装

本仓库是私有仓库时，安装前要先确保本机的 git 能访问它（比如已运行 `gh auth login`，或配好了 SSH key）。

### Claude Code

在 Claude Code 里分两次发送：

```
/plugin marketplace add KnifelfStudio/KnifelfSkill
```

```
/plugin install knifelfskill@knifelfskill
```

需要哪个扩展包就再装哪个，比如：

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

- Claude Code 和 Codex：`hooks/hooks.json` 在会话开始、清空和压缩上下文时运行 `hooks/session-start.js`，它读取这份规范、去掉文件头、加上当前强度，作为会话上下文注入。
- omp：直接把这份规范当成始终生效的规则。

规范控制在约 1500 字以内，因为 Codex 会把超过约 2500 token 的 hook 输出转存到文件里。

## 目录

```
.claude-plugin/       Claude Code 插件清单和市场（omp 也读这里的市场）
.codex-plugin/        Codex 插件清单
.agents/plugins/      Codex 市场
hooks/                SessionStart hook
rules/knifelfskill.md      核心规范（唯一来源）
skills/               11 个通用技能
plugins/ks-*/         4 个平台扩展包，每个都是独立插件
tests/                自检测试
```

## 开发

```bash
node --test
claude plugin validate .
```

测试只有一个文件：一张表覆盖 hook 的所有强度来源组合，另外检查规范长度、技能命名、规范和技能之间的路由是否对得上、各宿主清单的名字和版本是否一致。改了技能名或加了技能，测试会提醒你同步更新核心规范。

发版时同时改所有插件清单和市场里的版本号，测试会检查它们一致。

## 新增扩展包

1. 复制 `plugins/ks-android` 为 `plugins/ks-<平台>`，改两份清单里的名字和描述，重写 `skills/ks-<平台>/SKILL.md`。
2. 在 `.claude-plugin/marketplace.json` 和 `.agents/plugins/marketplace.json` 里各加一条。
3. 在 `rules/knifelfskill.md` 的扩展包那一行加上它的名字。

漏了哪一步，`node --test` 都会报出来。

## 致谢

KnifelfSkill 的思路来自两个 MIT 许可的项目，文字为重新编写：

- [Superpowers](https://github.com/obra/superpowers)（Jesse Vincent）：技能驱动的开发流程、铁律和借口清单、子 agent 实现加审查。
- [Ponytail](https://github.com/DietrichGebert/ponytail)（Dietrich Gebert）：精简阶梯、强度档位、只读审查和审计、`shortcut:` 技术债约定。

## 许可

MIT
