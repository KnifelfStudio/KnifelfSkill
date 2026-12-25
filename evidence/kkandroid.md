# kkandroid 依据清单

查证日期：2026-12-25。结论的含义见 [README.md](README.md)。

## kkandroid

| 说法 | 结论 | 依据 |
|------|------|------|
| EncryptedSharedPreferences 已弃用 | 属实 | androidx security api 文件 |
| 明文流量默认允许到 API 27；debug-overrides 只在可调试包生效 | 属实 | developer.android.com 网络安全配置 |
| android/skills 的安装命令 | 属实 | 该仓库 README |
| 找依赖注入只写了 Hilt | 分库或版本，已补 | 补上 Dagger、Koin 和手写容器的找法 |
| "不保留活动"可复现进程恢复问题，配置变化和进程被杀是常见根因 | 没依据，已删或改口 | 经验说法，没有出处，已删 |
| 分层、TDD、审查清单 | 约定，不是事实 | 流程选择，沿用项目已有选择 |

## kkandroid-r8

| 说法 | 结论 | 依据 |
|------|------|------|
| AGP 9.3 的 optimization { enable = true }；全模式从 8.0 默认；优化资源缩减 8.12 起可开、9.0 默认 | 属实 | developer.android.com 缩减页 |
| "低版本用 proguard-android-optimize.txt"没提 AGP 9 已去掉旧文件 | 有误，已改 | AGP 9 发布说明，已补 |
| -keep class A 是否保住无参构造 | 分库或版本，已补 | AGP 9 默认打开 strictFullModeForKeepRules 后不再保住，已补 |
| JSON 字段变 null 的修法只讲了 Gson | 分库或版本，已补 | Gson 2.11 才自带规则且只保护 @SerializedName 字段（gson.pro、故障排查文档；2.10.1 没有该文件）；Moshi 分代码生成和反射（README）；kotlinx.serialization 分有无命名伴生对象（README）。已按库列表 |
| Retrofit、协程、Room、Parcelable 等规则多余 | 属实 | Retrofit 2.10+ 自带规则（源码）；其余见 Google 技能的说明 |
| retrace 路径、mapping.txt 每次构建覆盖、configuration.txt、tools:keep | 属实 | developer.android.com 缩减页 |
| -printusage 列出被删代码 | 没依据，已删或改口 | 所读官方页没提到，已删 |
| analyzeReleaseR8Config 需要 AGP 9.3+ | 属实 | android/skills r8-analyzer |

## kkandroid-anr

| 说法 | 结论 | 依据 |
|------|------|------|
| 后台线程改已挂载的 View 会泄漏同步屏障；Android 17 修复 | 属实 | 官方 ANR 诊断页；框架源码 ViewRootImpl |
| registerCalledFromWrongThreadListener 要 compileSdk 37；ENFORCE_THREAD_CHECKS_ON_VIEW_ROOT_IMPL_APIS | 属实 | Android 17 源码 |
| Robolectric 的 enforceViewMethodsCalledOnMainThread | 分库或版本，已补 | 只有 4.17-beta-1 起才有（robolectric 源码），已写明 |
| 没写各类 ANR 的时限 | 分库或版本，已补 | 补上官方数值：输入 5 s，前台广播 10 s、后台 60 s（14 起可能延长），服务 20 s / 200 s，并注明厂商可改 |
| SharedPreferences.commit 在当前线程同步写盘；跨进程调 ContentProvider 时在对方的线程池里跑 | 属实 | 官方 shared-preferences 页、processes-and-threads 页（进程内调用走调用者线程，该页只对 IBinder 明说） |
| 挂起不等于阻塞；runBlocking 只阻塞调用线程 | 属实 | kotlinx.coroutines 文档 |
| Debug Store 记录 2 s 以上的 LooperMsg | 属实 | 框架源码 ActivityThread |
| 三类主因的判定顺序、cgroup 冻结、futex 和磁盘等待的读法、没有 tid=1 时的找法 | 没依据，已删或改口 | 只有 Google 技能这么写，已删；堆栈诊断按官方页重写 |
| 主线程停在 nativePollOnce 的四种原因、输入类可忽略而广播和服务类不可忽略 | 属实 | 官方 diagnose-and-fix-anrs 页 |
| goAsync 计时到 finish 为止、JobService 回调超时、没有堆栈的报告、看锁的持有者 | 属实 | 官方 diagnose-and-fix-anrs 页 |
| HIGH / MEDIUM / LOW 的划分 | 约定，不是事实 | 分级约定 |

## kkandroid-security

| 说法 | 结论 | 依据 |
|------|------|------|
| "minSdk 低于 33 时要自己声明 DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" | 有误，已改 | androidx core 自己的清单已声明，改成去合并后的清单里确认 |
| onReceive 里拿不到发送者 | 分库或版本，已补 | API 34 起有 getSentFromUid，但要发送方主动开启，已补 |
| 用 hasSigningCertificate 核对签名 | 分库或版本，已补 | 只有 API 28+ 有，补上旧版本做法 |
| Messenger 里核对调用者 | 分库或版本，已补 | 要用 Message.sendingUid，已补（框架源码） |
| getCallingUid 在非 Binder 调用时返回自己的 UID；checkCallingOrSelfPermission 会退化成检查自己 | 属实 | 框架源码注释 |
| 粘性广播、signatureOrSystem 已弃用；knownSigner 从 API 31 | 属实 | 框架文档 |
| 不能用 PendingIntent.getCreatorPackage 认人 | 属实 | 框架文档的说明 |
| IntentSanitizer 从 AndroidX Core 1.9.0 起；嵌套 Intent 要核对目标并清掉授权标志 | 属实 | androidx api 文件；官方 intent-redirection 页 |
| 权限要每次检查、先判断要不要说明、用 RequestPermission、拒绝多次后不再弹窗 | 属实 | 官方 permissions/requesting 页 |
| JNIEnv 不能跨线程、局部引用要及时删、NewStringUTF 只收 Modified UTF-8、Get 之后必须 Release、有异常时不能再调 JNI、C++ 异常不能越过边界 | 属实 | 官方 perf-jni 页 |
| native 层只收文件描述符、不直接 fopen 路径；native 只拿短期密钥 | 没依据，已删或改口 | 只有上游技能这么写，已删（Google） |
| 报告格式 | 约定，不是事实 | 流程选择 |

## kkandroid-testing

| 说法 | 结论 | 依据 |
|------|------|------|
| 截图测试按 9.5.0-alpha03 分界 | 分库或版本，已补 | 官方页现在写 AGP 9.5+，还要在 gradle.properties 开两个实验开关；旧插件不再维护。已改 |
| DeviceConfigurationOverride | 分库或版本，已补 | Compose UI 1.7 起才有（androidx api 文件），已写明 |
| Hilt 测试的编译依赖只写了 kspAndroidTest | 分库或版本，已补 | 补上仍用 kapt 的项目和 Koin |
| "端到端约占 5%"、九种截图尺寸当成规范写 | 没依据，已删或改口 | 官方文档只给金字塔形状，数字是 Google 技能的取值，已标明 |
| 没有框架时默认选 JUnit4、Hilt、MockK 等 | 约定，不是事实 | Google 技能的推荐，已写明不是要求；项目有的一律沿用 |
| HiltAndroidTest + HiltAndroidRule、自定义 runner | 属实 | Google 技能随附的官方文档 |

## kkandroid-modernize

| 说法 | 结论 | 依据 |
|------|------|------|
| 全屏 Dialog 只要 usePlatformDefaultWidth=false 和 fillMaxSize | 有误，已改 | 还要 decorFitsSystemWindows=false（官方全面屏文档） |
| "Hilt ≥ 2.59.2"像是可以先升 | 有误，已改 | Hilt 插件 2.59+ 只支持 AGP 9，必须和 AGP 同一步升（Dagger 发布说明） |
| "Paparazzi alpha04 及以下不兼容 AGP 9" | 有误，已改 | 发布说明：alpha04 坏在 Gradle 9，alpha05 仍是 AGP 8，要 alpha05.1 起 |
| 键盘遮挡的内边距 | 分库或版本，已补 | imePadding 和已含键盘的 contentWindowInsets 只能用一个，已补 |
| 全面屏何时强制 | 分库或版本，已补 | targetSdk 35 且 Android 15+；targetSdk 36 起大屏忽略方向限制，37 没有退出开关。已补 |
| AGP 9.0 要 Gradle 9.1、JDK 17、Kotlin 2.2.10；9.5 要 Gradle 9.6；退出开关在 AGP 10 去掉 | 属实 | AGP 发布说明 |
| kapt 不能和内置 Kotlin 一起用，可用 com.android.legacy-kapt | 属实 | 官方内置 Kotlin 迁移文档 |
| KSP ≥ 2.3.6 | 没依据，已删或改口 | 只有 Google 升级技能这么写，已删 |
| AGP 9.0 要求 KSP 至少 2.2.10-2.0.2 | 属实 | AGP 9.0 发布说明 |
| Navigation 3 的迁移路径和示例 | 属实 | Google 官方技能随附的文档 |
| XML 迁 Compose 的十步 | 约定，不是事实 | Google 技能的步骤 |

## kkandroid-compose-perf

| 说法 | 结论 | 依据 |
|------|------|------|
| 图片一律用 Coil AsyncImage | 分库或版本，已补 | 官方图片优化页写 Coil 或 Glide。改成用项目已有的加载库，分别写 Coil 2/3 和 Glide，别的库查自己的文档 |
| 各接口没写最低版本 | 分库或版本，已补 | 从 androidx 各版本 api 文件查出并列表：onLayoutRectChanged 1.8、onVisibilityChanged 1.9、mutableStateSetOf 1.8、SideEffect(key) 1.12、computedStateOf 1.13 等 |
| composed 有"每个节点的子组合成本" | 有误，已改 | 说法不准：是每个用到它的元素都要多跑一次组合（ui 源码；官方已不推荐） |
| 强跳过从 Kotlin 2.0.20 默认；不稳定参数按 === 比较 | 属实 | Compose 编译器文档 |
| onPlaced 和 onGloballyPositioned 的时机；contentPadding 在测量时读；contentType 为 null 时也能复用 | 属实 | Compose 1.10.6 源码（0.12.2 你改写时的依据，再核对一致） |
| by 和 .value 是同一次读取；Row、Column、Box 是内联 | 属实 | androidx 源码 |
| painterResource 在主线程按原尺寸解码位图 | 属实 | androidx 源码 |
| graphicsLayer 的 lambda 不触发重组；alpha 介于 0 和 1 时走离屏缓冲；ModulateAlpha 不走 | 属实 | androidx 源码和文档 |
| Path.rewind 比 reset 省；SideEffect 的执行顺序 | 属实 | androidx 源码 |
| SubcomposeAsyncImage 不适合列表 | 属实 | Coil 文档 |
| 给集合模型加 @Immutable 会更慢、何时建议去掉注解、预取项会误触发曝光埋点 | 没依据，已删或改口 | 只有 Google 技能这么写，已删；只留比较方式从 === 变成 equals 这个事实，注明要先测 |
| 先证明再立项、报告格式、1 到 10 项的固定列表用 Column | 约定，不是事实 | 本项目的流程选择 |
