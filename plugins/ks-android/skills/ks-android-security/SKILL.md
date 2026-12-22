---
name: ks-android-security
description: Android 安全审计和加固：Intent 与组件导出、PendingIntent、ContentProvider、跨进程调用方身份校验、自定义权限、运行时权限流程、JNI 与原生代码边界。写或审查涉及 exported 组件、深链接、广播、Service、权限、JNI 的代码时使用。提炼自 Google 官方 android/skills 的 android-intent-security、android-permissions-security、android-jni-security。Use for Android security review and hardening.
---

# Android 安全

这是 `ks-review` 和 KnifelfSkill 安全底线在 Android 上的展开。审查时逐条对照"禁止"和"必须"清单；修复时一处一处改，并为每个修复写一个能复现问题的测试。

## 1. Intent 与组件

**禁止**

- 不验证就启动从不可信来源收到的嵌套 Intent（Intent 重定向）。必须核对解析出的组件包名和类名在白名单里，并去掉 URI 授权标志。
- 使用粘性广播 `sendStickyBroadcast`。
- 以为导出组件"在后台线程跑"或"里面有检查"就安全。
- 把 SSO、支付这类敏感功能暴露给没有签名级权限保护的组件。
- `onNewIntent` 里处理新 Intent 时不做和 `onCreate` 一样的安全检查。
- 创建可变的 `PendingIntent` 却不给底层 Intent 指定明确组件。
- ContentProvider 的查询条件用字符串拼接。
- 在 `BroadcastReceiver.onReceive` 里用 `Binder.getCallingUid()` 判断发送者（拿到的是自己的 UID）。

**必须**

- 不需要被外部调用的组件显式写 `android:exported="false"`。
- 同一开发者的应用之间通信，导出组件用 `protectionLevel="signature"` 的自定义权限保护。
- 校验所有传入的 extras，缺参数时优雅处理，不崩溃。
- 系统事件依赖受保护广播；自定义广播用签名权限保护，动态注册的接收器用 `RECEIVER_NOT_EXPORTED`（minSdk < 33 时要声明 `${applicationId}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` 签名权限）。
- `onNewIntent()` 里先 `setIntent(newIntent)` 再处理。
- `PendingIntent` 默认用 `FLAG_IMMUTABLE`。
- 导出的 ContentProvider 设置 `readPermission` 和 `writePermission`，查询和更新用参数化的 selection。
- 导出的 AIDL/Messenger 服务在每次调用时校验调用方签名证书。
- 项目有 AndroidX Core 1.9.0+ 时，用 `IntentSanitizer` 清洗要转发的 Intent。

## 2. 权限和调用方身份

**禁止**

- 从 Intent extras 里取包名（`calling_package`、`sender`）来判断调用方，这可以伪造。
- 用 `PendingIntent.getCreatorPackage()`/`getCreatorUid()` 认证广播或 IPC 的发送方。
- 只加清单权限却保留可伪造的 extras 检查。
- 在供外部调用的方法里用 `checkCallingOrSelfPermission()`/`enforceCallingOrSelfPermission()`（本地调用或调用身份丢失时会退化成检查自己的权限）。
- 使用已废弃的 `signatureOrSystem`。
- 保留 `<grant-uri-permission android:pathPrefix="/" />` 或空前缀这种通配授权。
- 权限被拒后无限循环地再次申请；前台和后台定位放在同一次申请里；把权限状态缓存在内存字段里。

**必须**

- 用 `Binder.getCallingUid()` 加签名证书（`PackageManager.hasSigningCertificate` 或 `getPackagesForUid`）认证调用方。注意它只在 Binder 调用进行中才返回远端 UID，在 `onStartCommand()`、`onBind()` 里返回的是自己的 UID，要拒绝这种情况。
- AIDL 中修改数据的方法用 `enforceCallingPermission()`/`checkCallingPermission()` 做方法级检查。
- 合作方应用用 `signature|knownSigner`（API 31+）并声明证书摘要。
- 分开读写权限时，在 `<manifest>` 根级声明签名级 `<permission>`。
- URI 授权保留 `grantUriPermissions="true"` 但限定到具体子路径（如 `/shared/`），或者用运行时按 URI 授权。
- 运行时权限流程：先 `checkSelfPermission`；`shouldShowRequestPermissionRationale` 为真时先展示说明，从说明里的"继续"按钮再申请；用 `ActivityResultContracts.RequestPermission()`；被永久拒绝时引导到 `Settings.ACTION_APPLICATION_DETAILS_SETTINGS`。
- 每次操作前动态检查权限，受保护的系统 API 调用包 `try/catch SecurityException`（单次授权可能随时被收回）。
- 优先用不需要权限的方案：选图用 Photo Picker（`PickVisualMedia`）而不是申请存储权限；先申请前台定位，授权后再单独申请后台定位。

## 3. JNI 与原生代码

**禁止**

- 把 `JNIEnv*`、局部 `jobject`、`jclass` 存进静态变量或跨线程使用。
- 把文件或网络来的原始字节直接交给 `NewStringUTF()`（先清洗成合法的 Modified UTF-8）。
- 把文件路径字符串传到原生层直接 `fopen()`；应在 Kotlin/Java 侧把路径规范化到应用目录内、打开得到 `ParcelFileDescriptor`，只把整数 fd 传过去，原生层不要 `close(fd)` 或长期持有。
- 在 C/C++ 里硬编码密钥、密码、盐。
- 让 C++ 异常越过 `JNIEXPORT` 边界。

**必须**

- `external`/`native` 方法声明为 `private`，外面包一个公开方法先校验输入（非空、长度大于 0、上限）。
- 原生层检查数组非空、长度合法；复制数据用 `GetByteArrayRegion` 到自己的缓冲区；用 `GetByteArrayElements` 时检查返回值并且一定 `Release`。
- 每次 JNI 调用后检查 `ExceptionCheck()` 和空返回；出错时先释放缓冲区和局部引用再返回；用 `DeleteLocalRef` 及时释放循环中的局部引用。
- 缓存 `JavaVM*`（在 `JNI_OnLoad` 里），需要长期持有的对象提升为全局引用并用锁保护；可能在非 Java 线程运行的代码先 `GetEnv` 检查并附加线程。
- 主密钥放在 AndroidKeyStore，原生层只拿短期会话密钥；敏感缓冲区用完先清零再释放。
- 被 JNI 反射访问的 Kotlin/Java 成员加 `@Keep` 或写 R8 规则（见 `ks-android-r8`）。

## 报告格式

每条：安全类别 — 风险（组件劫持、数据泄露、权限提升等）— `文件:行` — 具体攻击情形 — 修复的关键代码或清单片段 — 验证方法。

## 来源

提炼自 [android/skills](https://github.com/android/skills) 的 `security/android-intent-security`、`security/android-permissions-security`、`security/android-jni-security`（Google LLC，Apache-2.0），用中文重写。
