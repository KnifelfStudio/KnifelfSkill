---
name: ks-ios
description: KnifelfSkill iOS 扩展包的入口。在 iOS 或 Apple 平台项目（有 .xcodeproj、.xcworkspace 或 Package.swift）里写代码、测试、调试、验证或审查时先加载它：它告诉你通用流程在 iOS 上怎么落地，以及该接着加载哪个 iOS 专项技能（SwiftUI、界面适配与可访问性、Swift 并发）。Use for any iOS, Swift, SwiftUI or Xcode work.
---

# iOS 扩展入口

流程仍按通用技能走（ks-clarify、ks-plan、ks-tdd、ks-debug、ks-verify、ks-review）。这里只说 iOS 上的落地方式，以及什么时候转到专项技能。项目已有的约定优先。

## 专项技能

| 情况 | 加载 |
|------|------|
| 写或审查 SwiftUI：状态与数据流、ForEach、导航、废弃 API、性能 | `ks-ios-swiftui` |
| 可访问性、设计规范、iPad 多任务和折叠屏适配、安全区、工具栏、本地化 | `ks-ios-design` |
| 并发编译错误、数据竞争、async/await 改写、Swift 6 迁移 | `ks-ios-concurrency` |

## 动手前先看

部署目标（iOS 版本）、SwiftUI 还是 UIKit、依赖管理（SPM、CocoaPods）、并发模型（async/await、Combine、回调）、有没有启用 Swift 6 严格并发检查。新代码跟着项目现有的选择走。

## 定位代码

用 `ks-locate` 的 ksgraph 查。iOS 常用的入口：

- **界面文字**：`explore "那段文字"` 找到 `Localizable.strings` 或 String Catalog 里的 key，再 `explore "key"` 找视图。
- **页面**：SwiftUI 的 `XxxView`、`navigationDestination`，UIKit 的 `UIViewController` 子类；storyboard 和 xib 的 identifier 用 `explore "identifier"` 按字面搜。
- **扩展**：同一个类型常分散在多个 `extension` 里，`find 类型名` 会把它们都列出来。

## 七步阶梯的 iOS 版

- 先找系统框架已有的：`Codable`、`URLSession` 的 async API、`Observation`（`@Observable`）、`UserDefaults`、`FileManager`、`Foundation` 的格式化器（`formatted()`）。
- 已在用的库能做就不加新库；不为网络请求再包一层没人要的通用网络框架。
- 只有一个实现的 protocol 不写，除非测试需要替换它（这时也只抽出测试需要的那几个方法）。

## TDD 与测试求精

- 业务逻辑放在不依赖 UIKit/SwiftUI 的类型里，用 XCTest 或 Swift Testing（`@Test`）测。
- Swift Testing 用 `@Test(arguments:)` 做表驱动；XCTest 里用一个数组循环断言，失败信息带上输入值。
- async 代码直接写 `async` 测试函数，不要用 `sleep` 等待；需要控制时间就注入时钟。
- UI 测试（XCUITest）只留给少数关键流程，按 accessibility identifier 找元素。
- 网络用 `URLProtocol` 拦截或注入一个协议化的客户端，不真的发请求。

## 调试

- 崩溃先读完整的崩溃日志和堆栈，符号化后看崩溃线程；`EXC_BAD_ACCESS` 打开 Address Sanitizer 和 Zombie 复现。
- 数据竞争打开 Thread Sanitizer；主线程卡顿用 Instruments 的 Time Profiler 或 Hang 检测。
- 内存问题用 Memory Graph Debugger 找循环引用，用 Instruments 的 Leaks 和 Allocations 确认。
- 只在 release 包复现：检查编译优化级别、条件编译、未初始化或强制解包。

## 验证命令

按项目实际情况跑，以退出码为准：

```bash
swift test                                   # Swift Package
xcodebuild test -scheme <Scheme> -destination 'platform=iOS Simulator,name=iPhone 16'
xcodebuild build -scheme <Scheme> -destination 'generic/platform=iOS'
swiftlint                                    # 项目配置了的话
```

## 审查时额外看

装了界面扩展包时，视觉风格和"AI 味"问题（配色、渐变、emoji 图标、字号层级、模板化布局）交给 `ks-ui-review`，本包只看平台实现。

1. **内存**：闭包里强引用 `self` 造成循环引用；delegate 没用 `weak`；`Timer`、通知、KVO 没有释放。
2. **主线程**：UI 更新不在主线程；该标 `@MainActor` 的没标；主线程上做同步 I/O 或大计算。
3. **并发**：`Task` 没有取消处理；actor 重入导致状态不一致；`Sendable` 警告被 `@unchecked` 压掉而不是真正解决。
4. **强制解包和 `try!`**：在输入来自网络、用户或文件的地方出现。
5. **生命周期**：App 进入后台、被系统终止后状态恢复；SwiftUI 里 `@State` 和 `@StateObject` 用错导致状态被重建。
6. **兼容**：用了高于部署目标的 API 却没有 `if #available` 判断。

## 安全底线（iOS）

- 令牌、密码放 Keychain，不放 `UserDefaults` 或明文文件；不把密钥写进代码或 Info.plist。
- 不关闭 ATS，不放开任意 HTTP；不跳过证书校验。
- URL Scheme 和 Universal Link 传进来的参数要校验。
- 日志里不打印个人信息和令牌，用 `Logger` 的 `privacy` 标注。
- 只申请需要的权限，Info.plist 里写清用途说明，并处理用户拒绝。

## 来源

专项技能提炼自 [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill)（Paul Hudson，MIT）、[AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill) 和 [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill)（Antoine van der Lee，MIT），各技能末尾注明了具体出处。SwiftData、Swift Testing 等更多主题可以另装 [twostraws/Swift-Agent-Skills](https://github.com/twostraws/Swift-Agent-Skills) 列出的技能。
