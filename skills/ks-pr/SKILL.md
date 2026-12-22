---
name: ks-pr
description: "Take a task or issue all the way to a reviewed PR: branch, TDD, verify, push, open PR, review-and-fix loop. Use only when the user invokes /ks-pr by name."
disable-model-invocation: true
argument-hint: "[issue URL or number | task description | PR URL]"
---

# 任务到 PR

把一个任务从需求做成一个审查干净的 PR。PR 留给用户合并，你不合并。

需要：git、GitHub 仓库、已登录的 `gh` 命令行。

## 1. 拿到任务

- 参数是已开 PR 的链接：继续这个 PR，不开新的。用 `gh pr view <编号> --comments` 读出还没解决的事，在它的分支上工作，跳过第 3 步的开 PR。
- 参数是 issue 链接或编号：`gh issue view <编号> --comments`。其他系统的工单用对应的连接器；没有就请用户把内容贴过来，不要猜。
- 参数是一段文字或没有参数：任务就是这段文字加上对话里讨论过的内容。
- 用一两句话复述任务，用大白话列出计划，并明确说出计划包括：推送分支、开 PR、在 PR 上发审查评论、回复并解决评论。**等用户说可以再开始。** 范围要扩大时先问。

## 2. 分支

- 确认工作区干净（`git status`）。不干净就停下问用户，不要替用户 stash 或丢弃改动。
- 从最新的默认分支切出功能分支。仓库有命名约定就照着来，没有就用 `feat/<编号>-<简短描述>` 或 `fix/<简短描述>`。

## 3. 实现并开 PR

- 需求有不清楚的地方先按 `ks-clarify` 问；多步任务先按 `ks-plan` 拆。
- 按 `ks-tdd` 实现，按 `ks-verify` 跑仓库已有的测试和 lint，以退出码为准。
- 提交、推送，用 `gh pr create --body-file <文件>` 开 PR。仓库有 PR 模板就按模板写；没有就写：改了什么、为什么、怎么测的、没测什么。

## 4. 审查循环（最多 5 轮）

每一轮：

1. 派一个**全新的**子 agent（没有子 agent 就自己清空思路重读），按 `ks-review` 审查 PR 的完整 diff，并把以前轮次已经驳回的意见告诉它，避免重复提。
2. 把发现作为 PR 审查评论发出去，标题写 `ks-review（第 N 轮）`。
3. 逐条处理：该修的修，不修的在评论里回复理由。
4. 所有修改在本轮一次推送，然后把已处理的评论标为已解决。
5. 跑 `ks-verify`。审查没有新发现就结束循环。

5 轮之后还有问题：停下，把剩下的问题列给用户。

## 5. 交付

告诉用户：PR 链接、做了什么、审查了几轮、修了什么、驳回了什么及理由、哪些没验证。不要合并，不要删分支。
