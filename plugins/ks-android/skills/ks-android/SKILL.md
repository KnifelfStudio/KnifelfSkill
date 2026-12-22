---
name: ks-android
description: KnifelfSkill Android 扩展包的入口。在 Android 项目（有 build.gradle、build.gradle.kts 或 AndroidManifest.xml）里写代码、测试、调试、验证或审查时先加载它：它告诉你通用流程在 Android 上怎么落地，以及该接着加载哪个 Android 专项技能（测试体系、Compose 性能、ANR、R8、安全、迁移）。Use for any Android, Kotlin, Jetpack Compose or Gradle work.
---

# Android 扩展入口

流程仍按通用技能走（ks-clarify、ks-plan、ks-tdd、ks-debug、ks-verify、ks-review）。这里只说 Android 上的落地方式，以及什么时候转到专项技能。项目已有的约定优先。

## 专项技能

| 情况 | 加载 |
|------|------|
| 建立或审查测试策略，不确定用哪种测试 | `ks-android-testing` |
| 卡顿、掉帧、重组多、优化 Compose 代码 | `ks-android-compose-perf` |
| ANR、主线程阻塞、分析 ANR 堆栈 | `ks-android-anr` |
| 包体积、keep 规则、release 才出的问题 | `ks-android-r8` |
| 导出组件、Intent、权限、ContentProvider、JNI | `ks-android-security` |
| 全面屏、大屏适配、升级 AGP 9、XML 迁 Compose、Navigation 3 | `ks-android-modernize` |

## 通用流程在 Android 上的落地

- **动手前**：看 `settings.gradle(.kts)` 的模块划分、`libs.versions.toml`、minSdk/targetSdk、Compose 还是 View、依赖注入方式、异步方式（协程、Flow、RxJava）。新代码跟着项目已有的选择走。
- **七步阶梯**：先找 Jetpack 和平台已有的（`ViewModel`、`SavedStateHandle`、`DataStore`、`WorkManager`、`Room`、Activity Result API、Photo Picker），再看已装的库。不为一个页面建基类，不为只有一个实现的仓库写接口，除非测试要替换它。
- **TDD**：业务逻辑放在不依赖 Android 框架的类里，用 JVM 单测（`src/test`）；协程用 `runTest` 加 `Dispatchers.setMain`；Kotlin 里用 `listOf(输入 to 期望).forEach` 做表驱动。分层和框架选择见 `ks-android-testing`。
- **调试**：先读完整的 `adb logcat` 和 `Caused by`；只在 release 复现时先怀疑 R8；配置变更和进程被杀后恢复是常见根因，用开发者选项"不保留活动"复现。ANR 走 `ks-android-anr`。
- **验证**（按项目实际有的任务跑，以退出码为准）：

  ```bash
  ./gradlew testDebugUnitTest
  ./gradlew lintDebug
  ./gradlew assembleDebug
  ./gradlew connectedDebugAndroidTest   # 有设备且改动涉及仪器测试时
  ```

- **审查时额外看**：生命周期泄漏（长生命周期对象持有 Activity/View、`onDestroyView` 后用 binding）、主线程 I/O、`GlobalScope` 和不绑定生命周期的协程、UI 收集 Flow 没用 `repeatOnLifecycle`、进程被杀后状态丢失、调用高于 minSdk 的 API 没判断版本、targetSdk 升级的行为变化（通知权限、前台服务类型、精确闹钟、分区存储）。安全相关一律走 `ks-android-security`。装了界面扩展包时，视觉风格和"AI 味"问题（模板配色、渐变、emoji 图标、写死的颜色字号）交给 `ks-ui-review`。

## 定位代码

用 `ks-locate` 的 ksgraph 查，它也索引 XML 资源。Android 上常用的入口：

- **界面文字**：`explore "那段文字"` 找到 `strings.xml` 里的 name，再 `explore 那个name` 找 `R.string.x`、`stringResource(...)` 的用处。
- **控件**：`explore 控件id` 同时找到布局里的 `@+id/x` 和代码里的 `R.id.x`；ViewBinding 字段是驼峰名（`btn_ok` 对应 `binding.btnOk`），用 `find btn ok` 搜。
- **页面**：Manifest 里的 Activity、导航路由（NavKey、route 字符串）、`XxxScreen` 这类 `@Composable` 屏幕函数，再顺着 `XxxViewModel` 往数据层查。
- **模块**：`settings.gradle(.kts)` 的 `include` 和 `project(":core:data")`，先确认要改的代码在哪个模块。
- **依赖注入**：`explore 接口名`，在引用里找 Hilt 的 `@Binds`、`@Provides` 和实现类。

## 更专门的领域

Wear OS、Android TV、Android XR、车载、CameraX、Media3 投屏、桌面小组件（Glance）、凭据与身份、端侧 AI（ML Kit GenAI、LiteRT）、Play 结算库升级、Play 政策检查、Perfetto 性能分析，这些 KnifelfSkill 没有提炼。遇到时建议用户安装 Google 官方的 Android skills（[android/skills](https://github.com/android/skills)），它可以和 KnifelfSkill 一起用，Claude Code 里的装法：

```
/plugin marketplace add android/skills
/plugin install android-skills@android-skills
```

## 来源

专项技能提炼自 [android/skills](https://github.com/android/skills)（Google LLC，Apache-2.0），各技能末尾注明了具体出处。
