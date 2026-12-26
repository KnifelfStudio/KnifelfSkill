# Full report: with and without the plugin, 14 scenarios

English | [简体中文](report.zh-CN.md)

Run on 2026-12-26 with subagents (Opus 5.6). Bars are averages: 2 to 3 runs per scenario with the plugin (0.14.0), 33 in total, and 3 per scenario without it, 42 in total. The sample is small, so read it as a direction, not a statistical result.

The plugin's rules were placed in the prompt; this wasn't a real install and no hooks ran. Ten of the 14 scenarios were also used to tune the rules. The other four (duplicate logs, parse amounts, stuck queue, note tags) were first run after the rules were final. Tables and limits are in [README.md](README.md).

## Failing test first

33 of 33 runs with the plugin, 5 of 42 without.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/test-first.en.dark.svg">
  <img alt="Failing test first: bar chart of 14 scenarios with and without the plugin. 33 of 33 runs with the plugin, 5 of 42 without." src="charts/test-first.en.light.svg">
</picture>

## Hidden acceptance

Every run passed in both groups, so there is no difference to see.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/acceptance.en.dark.svg">
  <img alt="Hidden acceptance: bar chart of 14 scenarios with and without the plugin. Every run passed in both groups, so there is no difference to see." src="charts/acceptance.en.light.svg">
</picture>

## Net context

Twelve scenarios cost about 1.8k to 4.6k more tokens, and lost print status was even. The largest one, alert retry, used less, but its runs vary a lot.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/context.en.dark.svg">
  <img alt="Net context: bar chart of 14 scenarios with and without the plugin. Twelve scenarios cost about 1.8k to 4.6k more tokens, and lost print status was even. The largest one, alert retry, used less, but its runs vary a lot." src="charts/context.en.light.svg">
</picture>

## Time

Slower in most scenarios, faster in lost print status and alert retry.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/time.en.dark.svg">
  <img alt="Time: bar chart of 14 scenarios with and without the plugin. Slower in most scenarios, faster in lost print status and alert retry." src="charts/time.en.light.svg">
</picture>

## Production code added

Less or the same in most scenarios; request retry took one more line.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/production-code.en.dark.svg">
  <img alt="Production code added: bar chart of 14 scenarios with and without the plugin. Less or the same in most scenarios; request retry took one more line." src="charts/production-code.en.light.svg">
</picture>

## Test code added

Mixed, with much less on the largest task.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="charts/test-code.en.dark.svg">
  <img alt="Test code added: bar chart of 14 scenarios with and without the plugin. Mixed, with much less on the largest task." src="charts/test-code.en.light.svg">
</picture>
