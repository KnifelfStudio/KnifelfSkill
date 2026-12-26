# 完整报告：装与不装，14 个场景

[English](report.md) | 简体中文

2026-12-26 用子 agent（Opus 5.6）跑的。柱子是平均值：装插件（0.14.0）每个场景 2 到 3 次，共 33 次；不装每个场景 3 次，共 42 次。样本小，当作方向看，不是统计结论。

运行时把插件规范放进提示，没有走真实安装，也没有走 hook。14 个场景里有 10 个是调规则时用过的，其余 4 个（日志重复、金额解析、队列卡住、笔记标签）定稿后才第一次跑。数据表和局限见 [README.zh-CN.md](README.zh-CN.md)。

## 先写测试、看到失败再改

装插件 33/33 次，不装 5/42 次。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/test-first.zh.dark.svg">
  <img alt="先写测试、看到失败再改：14 个场景装插件与不装的柱状图。装插件 33/33 次，不装 5/42 次。" src="charts/test-first.zh.light.svg">
</picture>

## 隐藏验收通过

两组全部通过，看不出差别。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/acceptance.zh.dark.svg">
  <img alt="隐藏验收通过：14 个场景装插件与不装的柱状图。两组全部通过，看不出差别。" src="charts/acceptance.zh.light.svg">
</picture>

## 上下文净增

12 个场景多用约 1800 到 4600 token，打印丢包持平，最大的告警重试反而更少，但每次差异很大。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/context.zh.dark.svg">
  <img alt="上下文净增：14 个场景装插件与不装的柱状图。12 个场景多用约 1800 到 4600 token，打印丢包持平，最大的告警重试反而更少，但每次差异很大。" src="charts/context.zh.light.svg">
</picture>

## 耗时

多数场景慢一些，打印丢包和告警重试更快。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/time.zh.dark.svg">
  <img alt="耗时：14 个场景装插件与不装的柱状图。多数场景慢一些，打印丢包和告警重试更快。" src="charts/time.zh.light.svg">
</picture>

## 新增业务代码

多数场景更少或一样，请求重试多 1 行。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/production-code.zh.dark.svg">
  <img alt="新增业务代码：14 个场景装插件与不装的柱状图。多数场景更少或一样，请求重试多 1 行。" src="charts/production-code.zh.light.svg">
</picture>

## 新增测试代码

有多有少，大任务上少得多。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/test-code.zh.dark.svg">
  <img alt="新增测试代码：14 个场景装插件与不装的柱状图。有多有少，大任务上少得多。" src="charts/test-code.zh.light.svg">
</picture>
