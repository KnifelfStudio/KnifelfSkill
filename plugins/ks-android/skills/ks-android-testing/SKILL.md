---
name: ks-android-testing
description: Android 测试体系的搭建与补齐。要给 Android 项目建立或审查测试策略、加单元测试、UI 行为测试、截图测试、数据库测试、导航测试或端到端测试，或不知道该用 Robolectric、Espresso、Compose 测试、Roborazzi、Paparazzi、Dropshots 中哪个时使用。提炼自 Google 官方 android/skills 的 testing-setup。Use for Android test setup and strategy.
---

# Android 测试体系

和 `ks-tdd` 一起用：先定该用哪一层测试，再按红绿流程写。测试求精不求多，下面的分层就是为了让每个测试放在最便宜又能抓住问题的那一层。

## 1. 先摸清现状（只读，出一份简短报告）

在 `libs.versions.toml` 和各模块构建文件里确认：

1. 依赖注入：Hilt、Koin、Anvil 还是手写 Dagger。
2. 本地单测框架：JUnit4 还是 JUnit5。
3. mock 框架：Mockito、MockK，还是没有。
4. Robolectric 的用法：只当平台类的假实现；在 JVM 上跑 Espresso/Compose UI 测试；还是配合 Roborazzi 做截图。
5. UI 是纯 Compose、纯 View 还是混合。
6. UI 行为测试：Compose 测试（`androidx.compose.ui:ui-test-*`）还是 Espresso（留意 Kaspresso 这类封装）。
7. 截图测试属于哪类：真机（Dropshots）、Robolectric（Roborazzi）、LayoutLib（Paparazzi 或 Compose Preview Screenshot Testing）。
8. 有没有端到端测试（UIAutomator、Appium）。

**项目已经选定的框架一律沿用**，不要换。

## 2. 没有测试框架时的默认组合

只在项目什么都没有、用户也没指定时用：

- 本地和仪器测试都用 JUnit4，覆盖率用 JaCoCo（只给有测试的模块加 `jacoco` 插件）。
- UI 行为测试：有 View 用 Espresso，纯 Compose 用 Compose 测试 API；都用 Robolectric 在 JVM 上跑。
- 截图测试：Compose Preview Screenshot Testing。先看 AGP 版本：9.5.0-alpha03 及以上用 `testOptions { screenshotTests.create(...) }` 的测试套件方式；更低的版本用旧的 `com.android.compose.screenshot` 独立插件，并告诉用户它已废弃。不要为了截图测试顺手升级 AGP，两种方式不要在同一个模块里混用。
- 需要真机截图时用 Dropshots；需要端到端时用 UI Automator。
- mock 只在确实需要时才加，选 MockK。

没有依赖注入框架：非跨平台项目装 Hilt；跨平台项目先问用户选 Koin 还是 kotlin-inject。仪器测试要配好自定义 `testInstrumentationRunner` 和框架要求的规则（Hilt：`@HiltAndroidTest` + `HiltAndroidRule`，编译器依赖用 `kspAndroidTest`）。

## 3. 可测性改造：先假实现，后 mock

- 依赖了 Android 框架类或外部库：优先用假实现（fake）。没有就抽一个接口，原代码改名为 `Default` 实现，假实现放在 `test` 或 `androidTest` 源集。
- 实在抽不出接口（拿不到源码）才 mock。
- UI 测试通过依赖注入在运行时替换慢的、不稳定的依赖，用来模拟：错误密码、断网、服务器宕机、坏 JSON、权限不足、磁盘满、没有前置摄像头；用内存数据库和内存仓库替换真实存储和网络，让测试又快又稳。

## 4. 每一层测什么

| 层 | 测什么 | 放哪 | 不测什么 |
|----|-------|------|---------|
| 单元 | ViewModel、Repository、DAO 等所有业务逻辑文件 | `test` | Activity、Compose 布局、DI 配置 |
| UI 行为 | 给定状态时界面对不对、用户操作后状态变化对不对 | `test`（Robolectric） | 像素和样式 |
| 数据库 | Room/SQLDelight 在真实 SQLite 上的行为，用内存库 | `androidTest` | |
| 截图 | 布局和样式在各种尺寸、主题、字号下对不对 | 按所选框架 | 交互行为 |
| 导航 | 返回键、深链接、多返回栈下"从首页退出"等 | `test` | |
| 端到端 | 少量关键用户旅程，约占全部测试的 5% | `androidTest` | 能在下层测的东西 |

## 5. 写法要点

- **Compose 行为测试**：用带 `ComponentActivity` 的 `ComposeTestRule`，这样能拿到字符串资源。先用语义匹配器找节点；一个节点要组合三个以上匹配器才能找到时，再用 `testTag`。每个界面都要测一次状态恢复。
- **View 行为测试**：用 Espresso 匹配和操作。
- **截图测试只测两类**：
  - 屏幕级：宽度 400、610、900dp 和高度 400、500、1000dp 组合成 9 种尺寸；再在 400×500 下各拍一张备选主题和 1.5 倍字号。
  - 组件级：每个组件在不同主题和字号下各一张。
  - 状态差别大的界面（比如加载中）通过注入状态拍一张，但截图不用来测行为。
- **模拟窗口尺寸和字号**：Compose 用 `DeviceConfigurationOverride`。
- **真机截图**只在验证和系统界面的交互时才需要（全面屏绘制、通知、画中画）。

## 6. 收尾

问用户要不要把测试策略写下来。同意的话：有 `AGENTS.md` 就更新它；没有就写 `docs/testing.md`（每类测试怎么跑、截图基准文件在哪），并新建 `AGENTS.md` 链接过去。

## 来源

提炼自 [android/skills](https://github.com/android/skills) 的 `testing/testing-setup`（Google LLC，Apache-2.0），用中文重写并按 KnifelfSkill 的测试求精原则整理。
