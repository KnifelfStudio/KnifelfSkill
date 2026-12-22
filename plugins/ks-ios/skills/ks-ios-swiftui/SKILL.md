---
name: ks-ios-swiftui
description: SwiftUI 代码的正确性、现代 API、视图结构、数据流、导航和性能规则。写、审查或重构 SwiftUI 代码，处理 @State/@Observable/@Binding、ForEach 标识、导航、动画、列表性能、替换已废弃 API 时使用。提炼自 twostraws/SwiftUI-Agent-Skill（SwiftUI Pro）和 AvdLee/SwiftUI-Agent-Skill（SwiftUI Expert）。Use for SwiftUI code writing and review.
---

# SwiftUI

先看项目的部署目标、Swift 版本和默认 actor 隔离设置，再套用下面和版本有关的建议；新 API 只在目标支持时用，或者用 `#available` 加回退。不改部署目标。做功能或修 bug 时只完成要求的改动，顺带看到的现代化改造单独列出建议，不擅自改。

## 1. 必然是 bug 的硬规则

- `@State` 一律 `private`（Xcode 27 起 `@State` 是宏，非 private 时初始表达式会在父视图重建时重复执行）；每个 `@State` 只在一个地方初始化。
- 只有子视图要修改父视图状态时才用 `@Binding`；父视图传进来、会变化的值不要存成 `@State`。
- iOS 17+：自己拥有的 `@Observable` 对象用 `@State`，注入且需要绑定的用 `@Bindable`，共享的用 `@Environment`。旧的 `ObservableObject` 体系里：自己拥有的用 `@StateObject`，注入的用 `@ObservedObject`。
- `@Observable` 类要标 `@MainActor`，除非项目默认隔离就是 MainActor。
- `ForEach` 的标识来自元素本身且稳定：**不要用 `.indices`、`\.offset`**，不要在 `body` 里现造 `UUID()`，不要从可编辑的内容派生 id；大结构体不要用 `id: \.self`。
- 每个 `ForEach` 元素产出的视图数量和种类固定；`List` 的每一行是一个视图。
- 自定义 `@Environment`/`@FocusedValue` 键里不要存闭包；`@Entry` 的默认值必须稳定（不要写 `Model()`、`Date()`、`UUID()`）。
- `.animation(_:value:)` 必须带 `value`。
- `@FocusState` 一律 `private`。
- 屏幕缩放从 `@Environment(\.displayScale)` 读，不用 `UIScreen.main`；不要重复叠加 `safeAreaInsets`。
- `@Observable` 类里不要用 `@AppStorage`（不会触发界面更新）。
- 预览用自带的假数据，不依赖网络和真实服务。

## 2. 现代 API（替换已废弃的写法）

很多旧 API 是"软废弃"（Xcode 不报警告），编译干净不代表用的是新 API。常见替换：

| 旧 | 新 |
|----|----|
| `foregroundColor()` | `foregroundStyle()` |
| `accentColor()` | `tint()` |
| `cornerRadius()` | `clipShape(.rect(cornerRadius:))` |
| `tabItem()` | `Tab` API，`TabView(selection:)` 绑定到枚举 |
| `onChange(of:) { newValue in }` 单参数版 | 零参数或双参数版 |
| `NavigationView` | `NavigationStack` / `NavigationSplitView` |
| `NavigationLink(destination:)` | `navigationDestination(for:)` |
| `.navigationBarLeading/Trailing` | 表达用途的 `.cancellationAction`、`.confirmationAction`、`.primaryAction` 等 |
| `overlay(view)`、`background(view)`、`mask(view)` | 带闭包的版本 |
| 手写 `EnvironmentKey` | `@Entry` 宏 |
| `AnimatableModifier`、手写 `animatableData` | `@Animatable` 宏 |
| `PreviewProvider` | `#Preview` |
| `showsIndicators: false` | `.scrollIndicators(.hidden)` |
| `Text("a") + Text("b")` | 文本插值 `Text("\(a)\(b)")`（保留本地化键） |
| `UIImpactFeedbackGenerator` | `sensoryFeedback()` |
| `UIViewRepresentable` 包 `WKWebView`（iOS 26+） | 原生 `WebView` |
| `GeometryReader` 做尺寸定位 | 优先 `containerRelativeFrame()`、`visualEffect()`、`Layout` |
| `String(format: "%.2f")`、手写日期格式 | `FormatStyle`：`Text(value, format: .number.precision(...))`、`Text(date, format: .dateTime...)` |
| `DispatchQueue.main.async`、`Task.sleep(nanoseconds:)` | async/await、`Task.sleep(for:)` |

## 3. 视图结构

- 把每个 `View` 类型当作一个失效边界：只给它要读的数据，把频繁变化的依赖放在尽量小的子树里。
- 不要用返回 `some View` 的计算属性或方法拆 `body`，抽成独立的 `View` 结构体（各自一个文件）。少量同一关注点、内联后长度也可接受的小辅助属性可以保留。
- 按钮动作、业务逻辑不内联在 `body` 或 `task()` 里，抽成方法或放进视图模型，方便测试。
- 视图初始化器保持轻量，重活放进 `task()`；异步工作用 `task()` 而不是 `onAppear()`（视图消失时会自动取消）。
- 能直接传 `action:` 就别包一层闭包：`Button("添加", systemImage: "plus", action: add)`。
- 去掉只包了一个视图的 `Group`；避免 `AnyView`，用泛型、`@ViewBuilder` 参数或抽子视图。
- 需要占位文字的多行输入用 `TextField(axis: .vertical)` 而不是 `TextEditor`；数字输入绑定到数值类型并用 `format:`。
- 动画串联用 `withAnimation { } completion: { }`，不要用延时；所有可点的东西用 `Button`，不用 `onTapGesture`（除非要点击位置或次数）。

## 4. 数据流

- 共享数据用 `@Observable` 类，尽量不再新写 `ObservableObject`/`@Published`。
- `@Observable` 里存的值类型实现 `Equatable`，相同值的赋值就不会触发通知。
- 读计算属性会把它用到的所有存储属性都记为依赖；读一个存储的结构体等于依赖整个结构体。
- 优先用 `$state`、`$binding`、`@Bindable` 投射出的绑定（包括 key path），不要在 `body` 里写 `Binding(get:set:)`。改写时注意：setter 对每次写入（含相同值）都触发，`onChange` 只在值变化时触发，两者不能随便互换。
- 窗口级的界面状态（当前标签、导航路径）放在场景根的 `@State` 或 `@SceneStorage`，不要放 `@AppStorage` 或单例，否则多窗口会互相干扰。
- SwiftData 配 CloudKit 时：不能用 `@Attribute(.unique)`，属性要么有默认值要么可选，关系一律可选。

## 5. 导航和弹出

- 同一个导航层级里不要混用 `navigationDestination(for:)` 和 `NavigationLink(destination:)`；同一个栈里每种数据类型只注册一次 `navigationDestination`。
- 弹出内容只和一个可选值有关时用 `alert(_:item:)`、`confirmationDialog(_:item:)`、`sheet(item:)`。
- 只有一个"好"按钮的 alert 可以不写按钮。
- 屏幕即使隐藏了标题也要设置有意义的标题（iOS 18+ 用 `.toolbar(removing: .title)` 隐藏）。

## 6. 性能

- 条件样式写在 modifier 的参数里（`.opacity(disabled ? 0.4 : 1)`），不要用 `if/else` 分出两个视图（会改变结构标识）；类型不同时用 `AnyShapeStyle` 抹掉。
- `body` 会被频繁调用：排序、过滤移出去，从数据源用 `let` 派生；缓存到 `@State` 时必须自己负责失效。
- 不要为格式化专门存 `DateFormatter` 属性，直接用 `Text(date, format:)`。
- `ScrollView` 里的大数据集用 `LazyVStack`/`LazyHStack`。
- 每行只传它的元素（`Row(item: item)`），不要传整个 store 加索引让行自己去查，否则任何元素变化都会刷新所有行；行有自己的模型时只创建一次并由父级持有。
- 自定义容器存构建好的内容（`@ViewBuilder let content: Content`），不要存会逃逸的闭包。
- 深度优化（拆分模型、只传需要的字段、把高频字段单独存放）只在确认有性能问题或用户要求深度审查时做，并用 Instruments 验证。
- `UIImage(data:)` 加载大图时考虑降采样。

## 审查格式

按文件分组；每条写行号、违反的规则、简短的改前改后代码。没问题的文件跳过。最后按影响列出优先修改的前几条（可访问性和正确性优先，其次废弃 API，再次性能）。

## 来源

提炼自 [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill)（Paul Hudson，MIT）和 [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill)（Antoine van der Lee，MIT），用中文重写。涉及 iOS 27、Xcode 27 的条目以原作 2026 年版本为准。
