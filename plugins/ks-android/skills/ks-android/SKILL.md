---
name: ks-android
description: KnifelfSkill 的 Android 扩展包。在 Android 项目（有 build.gradle、build.gradle.kts 或 AndroidManifest.xml）里写代码、写测试、调试、验证或审查时使用，补充通用技能的 Android 做法：Kotlin、Jetpack、Gradle、单元测试与仪器测试、生命周期和主线程问题。Use for Android, Kotlin, Jetpack Compose, Gradle work.
---

# Android 扩展

这份技能只补充平台做法，流程仍按通用技能走（ks-clarify、ks-plan、ks-tdd、ks-debug、ks-verify、ks-review）。项目已有的约定优先于这里。

## 动手前先看

`settings.gradle(.kts)` 的模块划分、`libs.versions.toml`、minSdk 和 targetSdk、用的是 Compose 还是 View、依赖注入（Hilt、Koin 或手写）、异步（协程、Flow 或 RxJava）。新代码跟着项目现有的选择走。

## 七步阶梯的 Android 版

- 先找平台和 Jetpack 已有的：`ViewModel`、`SavedStateHandle`、`DataStore`、`WorkManager`、`Room`、`Paging`、`Activity Result API`、`registerForActivityResult` 申请权限。
- 已在用的库能做就不加新库；不为一个工具函数引入整个工具库，Kotlin 标准库（`buildList`、`runCatching`、`takeIf`、集合操作）通常就够。
- 不为单个页面建 BaseActivity、BaseViewModel 这类基类，不为只有一个实现的仓库写接口，除非测试真的需要替换它。

## TDD 与测试求精

- 业务逻辑放在不依赖 Android 框架的类里，用 JVM 单元测试（`src/test`）测，几毫秒跑完。
- 协程用 `kotlinx-coroutines-test` 的 `runTest`，主线程调度器用 `Dispatchers.setMain` 替换；Flow 用 `turbine` 或 `first()`/`toList()` 断言。
- 必须用到 Context 时优先 Robolectric（项目已有的话），真机仪器测试（`src/androidTest`）只留给少数关键流程。
- Compose 用 `createComposeRule`，按语义（文字、`contentDescription`、`testTag`）找节点，不按布局层级。
- 表驱动：Kotlin 里用 `listOf(输入 to 期望).forEach { ... }` 或 JUnit5 `@ParameterizedTest` 一个测试覆盖一组边界。

## 调试

- 先读完整的 `adb logcat`（按包名或 PID 过滤），崩溃看 `AndroidRuntime` 的完整堆栈和 `Caused by`。
- ANR 看 `/data/anr/traces.txt` 或 Play 控制台的 ANR 报告，找主线程在干什么。
- 只在 release 包复现：先查 R8/ProGuard 规则和反射、序列化用到的类有没有被混淆或裁掉。
- 配置变更（旋转、深色模式、语言）和进程被杀后恢复是常见根因，用"开发者选项 → 不保留活动"复现。

## 验证命令

按项目实际有的任务跑，以退出码为准：

```bash
./gradlew testDebugUnitTest      # JVM 单元测试
./gradlew lintDebug              # Android Lint
./gradlew assembleDebug          # 能编译打包
./gradlew connectedDebugAndroidTest   # 只在有设备或模拟器、且改动涉及仪器测试时
```

多模块项目只改了一个模块时可以先跑 `:模块名:testDebugUnitTest`，交付前跑全量。

## 审查时额外看

1. **生命周期**：Activity、Fragment、View 被长生命周期对象（单例、静态字段、未取消的协程或回调）持有导致泄漏；在 `onDestroyView` 之后访问 binding。
2. **主线程**：主线程上做磁盘、网络、数据库或大计算；协程在错误的 Dispatcher 上执行；`runBlocking` 出现在主线程。
3. **协程作用域**：用 `GlobalScope`；没有绑定到 `viewModelScope` 或 `lifecycleScope`；在 UI 里收集 Flow 没用 `repeatOnLifecycle`。
4. **状态**：进程被杀后状态丢失；配置变更重复请求；Compose 里该 `remember` 的没 remember，或副作用写在组合函数主体里。
5. **兼容**：调用了高于 minSdk 的 API 却没做版本判断；targetSdk 升级带来的行为变化（通知权限、前台服务类型、精确闹钟、分区存储）。

## 安全底线（Android）

- 不在代码、`BuildConfig` 或资源里放密钥；敏感数据用 `EncryptedSharedPreferences` 或 Keystore。
- `exported` 的组件要有权限保护，处理外部 Intent 时校验数据；`WebView` 不随意开 `setJavaScriptEnabled` 和 `addJavascriptInterface`。
- 网络默认 HTTPS，不关闭证书校验，`network_security_config` 不放开明文流量。
- 日志里不打印令牌、手机号等个人信息；release 包关掉调试日志。
- 只申请功能需要的权限，并处理用户拒绝的情况。
