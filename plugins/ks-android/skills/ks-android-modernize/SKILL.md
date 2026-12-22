---
name: ks-android-modernize
description: Android 工程现代化与迁移：全面屏（edge-to-edge）和输入法避让、大屏与折叠屏自适应、升级到 AGP 9、XML 布局迁移到 Jetpack Compose、Navigation 2 迁移到 Navigation 3。做这些升级或迁移时使用。提炼自 Google 官方 android/skills 的 edge-to-edge、adaptive、agp-9-upgrade、migrate-xml-views-to-jetpack-compose、navigation-3。Use for Android migrations and modernization.
---

# Android 现代化与迁移

迁移按 `ks-plan` 拆成小步，每步都能编译、测试都通过；改界面前先用截图测试或截图留好基准（见 `ks-android-testing`）。

## 1. 全面屏（edge-to-edge）

1. 每个 Activity 在 `setContent` 之前调用 `enableEdgeToEdge()`。
2. 用到软键盘的 Activity 在清单里设置 `android:windowSoftInputMode="adjustResize"`。
3. 处理系统栏内边距，**只选一种方式，避免重复留白**：
   - 首选 `Scaffold`，把 `innerPadding` 传给内容。
   - Material 3 的 TopAppBar、BottomAppBar、NavigationBar、NavigationRail、各种 Drawer 和 ModalBottomSheet 会自己处理安全区。Material 2 的应用栏通过 `windowInsets` 参数传入内边距，不要给父容器加 padding，否则背景画不到系统栏下面。
   - Scaffold 之外的组件用 `Modifier.safeDrawingPadding()` 或 `windowInsetsPadding(WindowInsets.safeDrawing)`。
4. **列表**：把内边距传给 `LazyColumn` 的 `contentPadding`，并配合 `consumeWindowInsets`；不要给列表的父容器加 `Modifier.padding()`，那会裁掉内容、无法滚到系统栏后面。
5. **输入框**：每个 `TextField` 的父级要有 `imePadding()`、`safeDrawingPadding()` 之类，或 Scaffold 的 `contentWindowInsets` 设为 `safeDrawing`/`ime`，保证键盘不挡住输入框。
6. FAB 要在导航栏之上（放在 Scaffold 里或加 `safeDrawingPadding()`）；全屏 Dialog 设置 `usePlatformDefaultWidth = false` 并 `fillMaxSize()`。
7. 状态栏图标看不清时，在内容之上画一层半透明的状态栏保护条。

验证：`./gradlew build` 通过，并在三键导航和手势导航下各看一次首尾列表项、输入框和 FAB。

## 2. 大屏和折叠屏自适应

按顺序：先确认现状 → 去掉信箱黑边（不要锁方向和宽高比）→ 导航栏按窗口宽度在底部栏和侧边栏之间切换 → 用 Navigation 3 Scenes 或 Material 3 Adaptive 做列表-详情、辅助面板等多窗格布局 → 竖向列表按宽度增加列数（懒加载列表改网格，非懒加载列表改 Grid）→ 滚动时隐藏应用栏 → 保住配置变更后的状态（`rememberSaveable`、列表滚动位置、Navigation 3 返回栈和多返回栈、播放器状态）→ 按需加键盘快捷键、鼠标指针、悬停提示 → 折叠屏桌面模式。最后构建并跑截图测试，**不要自己更新截图基准**，提醒用户确认后再更新。

## 3. 升级到 AGP 9

1. 项目 AGP 还低于 9 时，先请用户用 Android Studio 的 AGP 升级助手升到最新稳定版并确认（用户明确要求跳过时，才由你按迁移指南升级）。注意每个 AGP 版本对 Gradle、JDK、Kotlin 的最低版本要求。不支持 KMP 项目。
2. 更新依赖：KSP 至少 2.3.6，Hilt 至少 2.59.2（据官方技能 2026-12 版）。
3. 迁移到 AGP 内置的 Kotlin 支持。
4. 迁移到新的 AGP DSL。
5. kapt 迁到 KSP，或改用 legacy-kapt。
6. 处理自定义 `BuildConfig` 字段。
7. 从 `gradle.properties` 删掉迁移用的过渡开关：`android.builtInKotlin`、`android.newDsl`、`android.uniquePackageNames`、`android.enableAppCompileTimeRClass`；不要添加 `android.disallowKotlinSourceSets=false`。

验证：IDE 同步成功、`./gradlew help` 成功、`./gradlew build --dry-run` 成功。不要跑 `clean`，浪费时间。Paparazzi 2.0.0-alpha04 及以下和 AGP 9 有兼容问题。

## 4. XML 迁移到 Compose（一次迁一个布局）

1. 选候选：用户没指定时，挑依赖少、复用多、改动风险低的布局。
2. 分析布局层级、自定义 View、数据绑定、主题和样式。
3. 写迁移计划，请用户确认。
4. 留基准：请用户给一张截图，或者写一个截图测试拍下 XML 版本。
5. 确认 Compose 依赖和编译器已配好。
6. 只迁这个布局需要的最小主题，保留原 XML 主题供互操作；遵循项目已有的命名和取值。
7. 写 Compose 版本，必须带一个 `@Preview`。
8. 用 `ComposeView`（Compose 嵌入 View）或 `AndroidView`（View 嵌入 Compose）替换使用处。
9. 对比基准截图和预览，只看布局和样式，直到一致；再写一个 Compose UI 测试。
10. 删除迁移完的 XML 和它的旧测试，但只删没有别处引用的代码和资源。

## 5. Navigation 3

- 从 Navigation 2 迁移前，先迁到类型安全的路由（type-safe destinations），再按官方迁移指南换成 Navigation 3。
- 返回栈由应用自己持有（可保存的返回栈）；用 entry provider DSL 把路由键映射到界面。
- 常见做法有官方示例：底部导航加多返回栈、深链接（静态 URI、带参数、合成返回栈）、Dialog 和 BottomSheet 目的地、列表-详情和双窗格 Scene、转场动画。遇到这些场景时安装官方技能查看示例代码（见 `ks-android`）。

## 来源

提炼自 [android/skills](https://github.com/android/skills) 的 `system/edge-to-edge`、`jetpack-compose/adaptive`、`build-system/agp/agp-9-upgrade`、`jetpack-compose/migration/migrate-xml-views-to-jetpack-compose`、`navigation/navigation-3`（Google LLC，Apache-2.0），用中文重写。
