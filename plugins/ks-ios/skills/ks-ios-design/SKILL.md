---
name: ks-ios-design
description: iOS 界面的可访问性、Apple 人机界面规范、可变窗口与折叠屏（iPad 多任务、iPhone Duo）适配、安全区、工具栏和本地化。写或审查 SwiftUI 界面、处理动态字体、VoiceOver、减弱动态效果、窗口尺寸变化、多语言文案时使用。提炼自 twostraws/SwiftUI-Agent-Skill（SwiftUI Pro）。Use for iOS accessibility, adaptive layout and localization.
---

# iOS 界面：可访问性、适配和本地化

## 1. 可访问性

- 不写死字号，用动态字体（`.font(.body)` 等）；需要自定义大小时用 `@ScaledMetric`（iOS 26+ 也可以 `.font(.body.scaled(by:))`）。读 `@Environment(\.dynamicTypeSize)`，不用旧的 `sizeCategory`。
- **图标按钮也要有文字**：`Button("添加用户", systemImage: "plus", action: add)`，界面只显示图标时文字留给 VoiceOver；`Menu` 同理。
- 图片：装饰图用 `Image(decorative:)` 或 `accessibilityHidden()`，有意义的图加 `accessibilityLabel()`。
- `accessibilityReduceMotion` 为真时，大幅度的位移动画换成淡入淡出。
- 颜色承载信息时，尊重 `accessibilityDifferentiateWithoutColor`，再加图标、图案或描边区分。
- 文字频繁变化的按钮（比如实时价格）加 `accessibilityInputLabels()` 方便语音控制。
- 可点的东西用 `Button`；不得不用 `onTapGesture` 时加 `.accessibilityAddTraits(.isButton)`。
- 点击区域至少 44×44。
- `.caption2` 太小，尽量不用；`.caption` 也要慎用。

## 2. 设计规范

- 字体、间距、圆角、动画时长等放进一个共享的常量枚举，全应用统一。
- 不要硬编码 padding 和栈间距，除非有明确要求；加粗用 `bold()` 而不是 `fontWeight(.bold)`；不要到处撒 `.semibold`。
- 空数据用 `ContentUnavailableView`（搜索无结果用 `.search`，会自动带上搜索词）。
- 图标加文字横排用 `Label`；层级颜色用系统的 secondary/tertiary 样式，不手调透明度；SwiftUI 里不用 `UIColor`。
- `Form` 里的 `Slider` 等控件包进 `LabeledContent`。
- 靠近屏幕或面板边缘的形状（iOS 26+）用 `ConcentricRectangle()`，圆角会跟随容器。
- 只在用户明确要求时才采用 Liquid Glass。

## 3. 可变窗口和折叠屏

窗口尺寸在场景生命周期内随时会变：iPad 可以自由调整窗口，可折叠的 iPhone Duo 开合时可用空间会变化（外屏宽而矮，内屏是常规宽高）。

- 布局按 `horizontalSizeClass`/`verticalSizeClass` 判断，不按设备类型或方向；判断展开布局用 `== .regular`（尺寸类是可选值，`!= .compact` 会把 nil 当成宽）。
- 不要强行覆盖尺寸类；只支持竖屏也不代表窗口一定窄。
- 假设内容一定放得下的页面（注册、购买、引导页）要能滚动或用 `ViewThatFits` 提供备选布局。
- 折叠和调整窗口不会重启应用，也不会改变 `scenePhase`；不同尺寸类切换不同视图层级时，把选择状态和导航路径放在两者之上，切换后不丢。
- **每种窗口尺寸下功能都要能用到**，不要因为紧凑布局就去掉某个功能。
- 用 `containerRelativeFrame()`、`visualEffect()` 获取可用空间，不用 `UIScreen.main`（折叠屏有两块屏）。
- 有 Xcode 27.1 时用它构建，旧版本构建的应用在 iPhone Duo 内屏上只会跑在兼容区域里。

## 4. 安全区

- 删掉模仿系统安全区的固定留白（比如为了避开 Home 指示条加的底部 padding），系统已经处理，而且尺寸会变。
- 内容确实要延伸到安全区外时指明边：`.ignoresSafeArea(edges: .top)`；不带参数的 `ignoresSafeArea()` 只用于背景和装饰。
- iOS 26+ 自定义底部操作栏用 `safeAreaBar()`，不要叠在 `ZStack` 里靠 padding 猜距离；图片延伸到侧边栏后面用 `backgroundExtensionEffect()`。

## 5. 标签栏和工具栏

- 用系统的 `TabView` 和工具栏，iPhone Duo 外屏可以把它们合并成竖向栏，自制的栏不会自动挪位置。
- 每个标签和工具栏按钮都同时给文字和图标。
- 用表达用途的位置（`.confirmationAction`、`.cancellationAction`、`.primaryAction`）。`NavigationSplitView` 里把工具栏声明在它控制的那一栏上。
- iOS 27+：溢出操作用 `ToolbarOverflowMenu`，不要自己做一个省略号菜单；常用操作和状态项设高可见优先级；最多一个 `.topBarPinnedTrailing`；相关按钮放进 `ToolbarItemGroup`。
- 弹出内容用系统的 sheet（配 `presentationDetents()`）、popover、alert；相邻的设置面板用 `inspector`，宽屏是侧栏、窄屏是 sheet。

## 6. 本地化

- 沿用项目现有的本地化方式（`.strings` 或 String Catalog），迁移需要明确要求。
- 承载界面文字的新属性和参数用 `LocalizedStringResource`。
- 包和框架里的文字指定 bundle：`Text("阅读列表", bundle: #bundle)`。
- 区域、日历、时区从环境读（`@Environment(\.locale)` 等），不用 `.current`，否则预览和局部覆盖不生效。
- 有歧义的文案和插值占位符写译者注释。
- 列表拼接用 `formatted()`，人名用 `PersonNameComponents`，用户输入的文本过滤用 `localizedStandardContains()`。
- 不要用 `+` 拼 `Text`，用插值。

## 验证

在 iPad 分屏和调整窗口、折叠屏开合（两块屏、各个方向）、最大动态字体、VoiceOver、从右到左语言下各检查一遍每个页面、sheet 和 popover。

## 来源

提炼自 [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill)（Paul Hudson，MIT）的 accessibility、design、resizability、localization 等参考文件，用中文重写。iOS 27、iPhone Duo 相关条目以原作 2026 年版本为准。
