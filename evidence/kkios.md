# kkios 依据清单

查证日期：2026-12-25。结论的含义见 [README.md](README.md)。

## kkios

| 说法 | 结论 | 依据 |
|------|------|------|
| 验证命令写死 iPhone 16 模拟器 | 有误，已改 | 模拟器随 Xcode 变，改成先列出再选 |
| swift test、xcodebuild、Swift Testing 参数化 | 属实 | Apple 文档 |
| @Observable | 分库或版本，已补 | iOS 17 起，已写明 |
| 测试、调试、审查清单 | 约定，不是事实 | 流程选择 |

## kkios-swiftui

| 说法 | 结论 | 依据 |
|------|------|------|
| "Xcode 27 起非 private 的 @State 初始值会在父视图重建时重跑" | 有误，已改 | Apple 技术说明 TN3211：正相反，27 的宏只创建一次；26 及以前每次重建都会跑。原作关于 private 的说法 Apple 文档里没有 |
| （新补）用 Xcode 27 编译时，行内默认值会让 init 里的赋值失效 | 分库或版本，已补 | TN3211 |
| 替换表没写最低系统版本 | 分库或版本，已补 | 从 Apple 文档逐个查出：Tab 18、双参 onChange 17、NavigationStack 16、sensoryFeedback 17、WebView 26 等，加了一列 |
| "避免新写 ObservableObject" | 分库或版本，已补 | iOS 17 以下它才是对的做法，已限定 |
| Equatable 可跳过相同赋值的通知 | 分库或版本，已补 | swift 仓库：6.2 起的宏才有 shouldNotifyObservers |
| @AppStorage 不能在 @Observable 里触发更新 | 属实 | 宏会把属性改写成计算属性，和属性包装器冲突（SE-0395）；开发者论坛有同样报告，Apple 没有正式答复 |
| 没写按钮的 alert 自带 OK；task 在视图消失时取消；大量子视图用惰性栈 | 属实 | Apple 文档 |
| body 里不做重计算；读到哪个属性才依赖哪个 | 属实 | Apple 性能文档、Observation 文档 |
| Text 用 + 拼接已弃用（26）；PreviewProvider 弃用（27） | 属实 | Apple 文档的弃用标记 |
| SwiftData 接 CloudKit 不支持唯一约束和非可选关系 | 属实 | Apple SwiftData 同步文档 |
| 环境键里不放闭包、@Entry 默认值要稳定、少用 Binding(get:set:)、两种导航写法不混用 | 没依据，已删或改口 | 只有上游技能这么写，已删（Paul Hudson、AvdLee） |
| List 里 ForEach 每项产出固定数量的视图，避免 AnyView | 属实 | WWDC23 第 10160 场 |
| 不用下标或随机 UUID 做标识；条件写进修饰符而不是 if/else | 属实 | WWDC21 第 10022 场 |
| 视图拆分、文件组织 | 约定，不是事实 | 写法偏好 |

## kkios-design

| 说法 | 结论 | 依据 |
|------|------|------|
| "点击目标至少 44×44" | 有误，已改 | Apple：44 是默认，最小 28×28 |
| ".caption2 太小，避免使用" | 没依据，已删或改口 | 它默认 11pt，正好是 Apple 给的最小字号，改成只放次要文字 |
| "旧版本编译的应用在 iPhone Duo 内屏只在兼容区运行" | 有误，已改 | Apple 分三档：iOS 26 SDK 居中留白，27 占大部分，27.1 全屏加竖排工具栏 |
| "最多一个 .topBarPinnedTrailing" | 没依据，已删或改口 | Apple 没有这个限制，只说用于突出的操作，已改 |
| 各接口的最低系统版本 | 分库或版本，已补 | ContentUnavailableView、inspector、containerRelativeFrame 17，ViewThatFits、LocalizedStringResource 16，safeAreaBar、ConcentricRectangle、scaled(by:) 26，ToolbarOverflowMenu 27（Apple 文档） |
| 按尺寸类别布局，不看机型和方向；不用 UIScreen.main | 属实 | Apple iPhone Duo 准备指南 |
| 工具栏按钮要同时有图标和文字 | 属实 | Apple iPhone Duo 准备指南 |
| 折叠不会重启应用或改变 scenePhase、不要强行覆盖尺寸类别、不带参数的 ignoresSafeArea 只用于背景 | 没依据，已删或改口 | 只有上游技能这么写，已删（Paul Hudson） |
| 两块屏幕上的功能和元素状态要保持一致 | 属实 | Apple 人机界面指南 iPhone Duo 篇 |
| 常量集中管理、bold() 而不是 fontWeight | 约定，不是事实 | 写法偏好 |

## kkios-concurrency

| 说法 | 结论 | 依据 |
|------|------|------|
| "nonisolated 会继承调用者隔离" | 有误，已改 | 只在打开 NonisolatedNonsendingByDefault 时成立；否则按 SE-0338 离开 actor。改成按项目设置分 |
| "Task 的起始隔离取决于同步前缀" | 有误，已改 | 实际是继承创建处的隔离；同步前缀是选择依据。已改写 |
| @concurrent、隔离的协议遵循、defaultIsolation | 分库或版本，已补 | 都要 Swift 6.2+（SE-0461、SE-0470、SE-0466），补上旧版本做法 |
| Approachable Concurrency 包含 NonisolatedNonsendingByDefault | 属实 | swift-build 的 Swift.xcspec |
| "Xcode 26 新项目常默认 MainActor" | 分库或版本，已补 | WWDC25 第 268 场：新建应用项目默认开；包和旧项目不是。已写准 |
| Mutex | 分库或版本，已补 | iOS 18 起；16 起可用 OSAllocatedUnfairLock，都不能跨 await 持有（Apple 文档） |
| async let 出错时自动取消；主线程等信号量会死锁 | 属实 | SE-0317；补上死锁的原因是 Task 继承了主 actor |
| continuation 必须恢复且只恢复一次 | 属实 | SE-0300 |
| @Observable 隔离报错、Thread.current 报错的修法 | 没依据，已删或改口 | 只有上游技能这么写，已删（AvdLee） |
| async 测试里用 fulfillment(of:) 代替 wait；Core Data 跨队列传 NSManagedObjectID | 属实 | Apple XCTest、Core Data 文档 |
| 跨隔离传非 Sendable 值、隔离的协议遵循、SwiftLint 的 async_without_await | 属实 | SE-0414、SE-0470、SwiftLint 源码 |
| 一次只修一类、每步编译 | 约定，不是事实 | 流程选择 |
