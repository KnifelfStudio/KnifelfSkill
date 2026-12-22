---
name: ks-ios-concurrency
description: Swift 并发：诊断数据竞争和隔离相关的编译错误，把回调代码改成 async/await，迁移到 Swift 6 严格并发，正确使用 Task、actor、@MainActor、Sendable、任务组和续体。遇到并发相关的编译错误、警告或线程安全问题时使用。提炼自 AvdLee/Swift-Concurrency-Agent-Skill。Use for Swift concurrency diagnostics and Swift 6 migration.
---

# Swift 并发

## 1. 动手前先确认项目设置（每次都做）

在 `Package.swift` 或 `.pbxproj` 里确认：

| 设置 | SwiftPM | Xcode |
|------|---------|-------|
| 语言模式 | `swiftLanguageModes` | Swift Language Version |
| 严格并发级别 | `StrictConcurrency` 实验特性 | `SWIFT_STRICT_CONCURRENCY` |
| 默认隔离 | `.defaultIsolation(MainActor.self)` | `SWIFT_DEFAULT_ACTOR_ISOLATION` |
| 即将启用的特性 | `.enableUpcomingFeature(...)` | `SWIFT_UPCOMING_FEATURE_*` |

Xcode 26 新建的项目往往默认 MainActor 隔离并开启"易用并发"，但**不要猜**，不确定就问。然后记下准确的编译诊断和出错的符号，判断隔离边界（`@MainActor`、自定义 actor、actor 实例、`nonisolated`），以及这段代码是不是真的和界面有关。

## 2. 底线

- **不要把 `@MainActor` 当万能修复**，要说明为什么这段代码确实属于界面。
- 优先结构化并发；`Task.detached` 必须有明确理由。
- 用 `@preconcurrency`、`@unchecked Sendable`、`nonisolated(unsafe)` 时，必须写明为什么安全，以及以后怎么去掉。
- 只做最小的安全改动，迁移时不顺手重构无关架构。

## 3. 常见诊断和最小修复

| 诊断 | 先问 | 最小修复 |
|------|------|---------|
| main actor 隔离的成员不能在非隔离上下文使用 | 真的属于界面吗？ | 把调用方隔离到 `@MainActor`；只有主线程归属正确时才 `await MainActor.run` |
| actor 隔离的类型不满足协议 | 这个要求必须在 actor 上执行吗？ | 用隔离的一致性（`extension Foo: @MainActor P`）；真正与隔离无关的要求才 `nonisolated` |
| 发送非 Sendable 值有数据竞争风险 | 跨了哪个隔离边界？ | 让访问留在同一个 actor 里，或把传递的值改成不可变值类型 |
| `async_without_await`（SwiftLint） | 协议、重写或 `@concurrent` 要求 async 吗？ | 去掉 `async` 或带理由地局部关闭；**不要加假 await** |
| 异步上下文里不能用 `wait(...)` | 是旧的 XCTest 等待吗？ | 改成 `await fulfillment(of:)` 或 Swift Testing |
| Core Data 并发警告 | `NSManagedObject` 跨了上下文吗？ | 传 `NSManagedObjectID` 或映射成 Sendable 值类型 |
| `@Observable` 的隔离或 Sendable 错误 | 标了正确的 actor 吗？ | 界面状态加 `@MainActor`，跨边界传 Sendable 快照 |
| 异步上下文不能用 `Thread.current` | 是在按线程调试吗？ | 按隔离来思考，用 Instruments 和调试器 |

快速修复只适用于问题局限在一个文件或类型、隔离边界清楚、一两步就能保持行为不变的情况。设置不明、跨模块、改公共 API 或要用不安全逃生口时，走完整流程。

## 4. 选对工具

| 需要 | 用 |
|------|----|
| 单个异步操作 | `async/await` |
| 数量固定的并行操作 | `async let`（抛错时自动取消） |
| 数量不定的并行操作 | `withTaskGroup` |
| 同步代码进入异步 | `Task { }`（继承当前 actor） |
| 共享可变状态 | `actor`（优先于锁和队列，隔离区尽量小） |
| 界面状态 | `@MainActor` |

- **Task 的起始隔离看它的同步前缀**（从 `{` 到第一个 `await`）：前缀里有需要主线程的操作（比如 `self.isLoading = true`）就保留继承的 `@MainActor`；没有就写 `Task { @concurrent in ... }`，只在更新界面时回到主线程。
- 需要离开调用方隔离的后台工作，用标了 `@concurrent` 的 async 函数；可以安全继承调用方隔离的用 `nonisolated`。

## 5. 必须遵守的检查项

1. 解读诊断前先核对构建设置。
2. 一次只解决一类错误（比如先清完所有 Sendable 问题），编译干净再继续，不要把无关修复混在一个提交里。
3. 跑测试，尤其是和 actor、生命周期、取消相关的测试；新测试优先用 Swift Testing。
4. 性能结论用 Instruments 验证，不要猜。
5. 长期运行的任务要验证能被释放和取消；长循环里检查 `Task.isCancelled`。
6. 异步上下文里不用信号量和临时加锁，用 actor 或 `Mutex` 表达归属。
7. **不要阻塞主线程等待异步工作**：在主线程上对 `Task { }` 用 `DispatchSemaphore.wait()` 会死锁。
8. **每个续体在每条回调路径上恰好 resume 一次**：多一次会崩溃，少一次调用方永远挂起。
9. 改写闭包为 async 时注意任务里对 `self` 的强引用造成的生命周期问题。

## Swift 6 迁移循环

构建 → 修一类错误 → 重新构建确认干净 → 跑测试 → 下一个文件或模块。修复引入了新警告就先解决，不要批量混改。

## 来源

提炼自 [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill)（Antoine van der Lee，MIT），用中文重写。
