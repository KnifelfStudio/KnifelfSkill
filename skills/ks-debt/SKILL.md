---
name: ks-debt
description: "List every `shortcut:` comment as a tech-debt report. Use for \"list tech debt\" or \"what shortcuts did we take\"."
---

# 技术债清单（只读）

按 KnifelfSkill 规范，每个有已知上限的捷径都写了 `shortcut: <上限>, <何时升级>` 注释。这个技能把它们汇总起来，免得临时方案悄悄变成永久方案。

## 扫描

跳过 `.git` 和 `.gitignore` 忽略的文件：

```bash
git grep -nE '(#|//|/\*|--|;) ?shortcut:'
```

不是 git 仓库就用 `grep -rnE` 加上排除 `node_modules`、`build`、`dist` 等目录。用户指定了别的标记词（比如 `/ks-debt TODO`），就搜那个词。

只算注释里的标记，跳过只是提到这个约定的文档文字，也跳过与偷懒无关的命中（比如"快捷键 shortcut"）。

## 输出

按文件分组，每条一行：

`文件:行` — 简化了什么 — 上限：<注释里写的上限> — 升级条件：<注释里写的触发条件>

注释里没写升级条件的，加上 `【无触发条件】`，这些最容易烂掉。想知道是谁写的，可以加 `git blame -L<行>,<行>`。

最后一行：`共 N 处，其中 M 处没写升级条件。` 一处都没有就说：`没有技术债标记。`

## 边界

只读，不改代码。用户要求时才把清单写进文件（比如 `KNIFELFSKILL-DEBT.md`）。
