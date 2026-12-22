---
name: ks-init
description: 项目初始化。用户说 /ks-init、"初始化项目""记一下这个项目怎么构建和测试"，或者刚接手一个仓库、CLAUDE.md 和 AGENTS.md 里还没有"项目命令（KnifelfSkill）"一节、要验证却不知道该跑哪条命令时使用：扫一遍仓库，找出构建、测试、lint、运行命令和模块结构，核对后写进 CLAUDE.md 或 AGENTS.md。Use to record a project's build, test, lint and run commands and module layout ("init", "初始化", "怎么跑测试").
---

# 项目初始化

目的：让"完成前验证"知道该跑哪条命令。结果写在 CLAUDE.md / AGENTS.md 里一段带标记的"项目命令"，三个宿主都会读到，完成拦截 hook 也从这里取测试命令。

## 工具：ksinit

本技能目录下的 `ksinit.js`，零依赖，只要 `node`，只读文件、不跑构建：

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/ks-init/ksinit.js"                       # 只打印，不写文件
node "${CLAUDE_PLUGIN_ROOT}/skills/ks-init/ksinit.js" --write [--target CLAUDE.md|AGENTS.md]
```

命令里还留着 `${CLAUDE_PLUGIN_ROOT}` 字样时（Codex、omp），改用本技能目录下 `ksinit.js` 的绝对路径。默认看当前目录，别的目录加 `--root <目录>`。

它认得：Gradle 和 Android（多模块、flavor、build-logic 里的约定插件、detekt / ktlint / spotless）、Node（npm / pnpm / yarn / bun、workspaces）、Python（uv / poetry / pdm、pytest、ruff、mypy）、Go、Rust、Flutter / Dart、Swift Package、Xcode、Maven、.NET、Makefile。根目录和下一层子目录都看（比如 Go 后端加 `web/` 前端）。Makefile 里的目标和 CI 里跑的测试命令优先，因为那是团队实际在用的。

## 步骤

1. **扫描**：先不带 `--write` 跑一次，看它找到了什么。
2. **核对**：拿 README、CONTRIBUTING、CI 配置对一遍，脚本猜错或漏掉的（比如测试要先起数据库、要指定 flavor、Xcode 的 scheme 和模拟器名）记下来。拿不准的命令，跑一次最快的那条确认能用（比如 `./gradlew help`、`npm run` 列脚本）；全量构建和设备测试很慢，先问用户再跑。
3. **给用户看**：把要写入的内容和要补充的说明给用户确认。
4. **写入**：用户同意后 `--write`。默认写进仓库里已有的 CLAUDE.md 和 AGENTS.md（CLAUDE.md 只是 `@AGENTS.md` 引用时只写 AGENTS.md）；两个都没有就按宿主选：Claude Code 用 `--target CLAUDE.md`，Codex 和 omp 用 `--target AGENTS.md`。
5. **补充说明**写在标记段的外面，紧跟在它后面，比如"跑测试前先 `docker compose up -d db`"。标记之间的内容重跑会被整段覆盖，标记外面的内容脚本从不改动。

## 注意

- 只改标记之间的内容，用户自己写的 CLAUDE.md / AGENTS.md 内容一个字都不动。
- 写进去的文件会进 git，团队共享；用户不想提交就让他自己决定放到 `CLAUDE.local.md` 之类的本地文件（这种情况用 `--target`）。
- 项目结构大改（加模块、换构建工具）后重跑一次。
