---
name: ks-locate
description: "Find code fast with a local code graph: definition, references, callers and impact in one query. Use for \"where is\", \"who calls\", \"what breaks if I change\" or a new codebase."
---

# 快速定位代码

## 工具：ksgraph

本技能目录下的 `ksgraph.js` 是一个零依赖的本地代码图谱，只要 `node`。在项目里第一次查询时自动建索引（一千个文件左右约一秒），以后每次查询只重新解析改过的文件，不用手动同步。索引放在项目根目录的 `.ksgraph/`，目录里自带 `.gitignore`，不会进 git。

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/ks-locate/ksgraph.js" explore <查询>
```

Claude Code 会把 `${CLAUDE_PLUGIN_ROOT}` 换成插件路径。命令里还留着 `${CLAUDE_PLUGIN_ROOT}` 字样时（Codex、omp），改用本技能目录下 `ksgraph.js` 的绝对路径。默认查当前目录所在的 git 仓库，别的目录加 `--root <目录>`。

| 命令 | 用途 |
|------|------|
| `explore <名字>` | 默认用这个。一次给出定义和带行号的源码、所有引用（标出在哪个函数里）、它用到的项目内符号、改它的影响面。名字可以写成 `类.方法` |
| `explore "<一段文字>"` | 按字面搜报错、日志、界面文案、接口路径，标出所在函数 |
| `find <关键词>` | 按名字模糊找符号，多个词也行，比如 `find login view model` |
| `refs` / `callees` / `impact <名字>` | 单独看引用 / 它用到的符号 / 影响面（`--depth` 调层数） |
| `status` / `index` | 看索引情况 / 强制重建 |

输出太长时加 `--limit 10`。

## 定位阶梯

从上往下，找到就停：

1. 手上有报错、日志、界面文字、接口路径：`explore "那段文字"`，字面最准。
2. 知道或能猜出名字：`explore 名字`；拿不准名字就 `find 几个关键词`。
3. 找到入口后，顺着 `refs` 往调用方查，或看 `callees` 往下查，直到找到真正要改的地方。
4. 前三步都不行，才用 Grep、Glob 全仓搜或读目录结构。
   Glob 只收匹配模式和可选的 path，没有 `-i` 这类大小写参数；要忽略大小写，用 Grep 加 `-i`。

- explore 给的源码就是文件当前内容，带行号，可以直接用，不必再 Read 同一段；被省略的部分按它提示的行号再读。
- 汇报位置一律写 `文件:行`。
- 改代码前跑一次 `impact`，把要同步改的调用方列进计划，这就是七步阶梯里"动手前先列出改动必须触达的所有地方"。

## 子 agent

图谱只在有人去查它时起作用。先自己用 ksgraph 查；需要通读大量文件归纳结论时，再派只读的 Explore 子 agent，并把上面的命令（换成真实的绝对路径）和要查的名字写进它的任务里，让它先查图谱再读文件。

## 局限

- 符号靠正则抽取，不做类型推断：同名方法会列出多个定义，看不到重载、动态派发、反射和注解生成代码里的调用关系。引用按整词搜，可能混进注释和同名的其他东西。结论拿不准时读源码确认。
- 支持 Kotlin、Java、C#、Dart、Scala、Swift、C/C++/Objective-C、JS/TS（含 Vue、Svelte 文件）、Go、Rust、PHP、Python、Ruby，以及 Android XML 资源（`string` 等的 name、`@+id`、Manifest 里的组件）。其他文件用字面搜索也能搜到。
- 超过 1MB 的文件和压缩过的单行文件不建索引。
- 查引用用 `git grep`；不是 git 仓库时扫已索引的文件，会慢一些。
- 有 LSP 工具时（Claude Code 装了官方的语言服务器插件，并且本机有对应的语言服务器），已经知道具体位置、要精确跳定义或查引用，用 LSP 更准；按名字和文字找东西、看影响面仍用 ksgraph。

## 来源

思路借鉴 [codegraph](https://github.com/colbymchenry/codegraph)（Colby McHenry，MIT）：预先建好符号索引，一次查询返回源码、调用关系和影响面，索引跟着文件改动增量更新。代码是重新编写的，换成了零依赖的做法。
