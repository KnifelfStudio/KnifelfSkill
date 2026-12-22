---
name: ks-android-r8
description: R8 与 ProGuard 配置审查。要缩小 Android 包体积、清理多余或过宽的 keep 规则、排查混淆配置，或检查 release 构建有没有开全优化时使用。不用于一般 Gradle 构建错误、Compose 性能或 CPU 分析。提炼自 Google 官方 android/skills 的 r8-analyzer。Use for R8 keep rules and app size work.
---

# R8 配置审查

只读审查，给出报告，不改项目文件（用户同意后才动手改，改完用 `ks-verify` 跑 release 构建并验证关键功能）。

## 1. 构建配置有没有开全

查 app 模块的 `build.gradle(.kts)` 和 `gradle.properties`：

- **AGP 9.3 及以上**：release 构建类型里 `optimization { enable = true }` 一项就同时开启代码压缩、资源压缩和 `proguard-android-optimize.txt`。有它就不要再报缺少这三项，也不要建议改回旧写法。
- **AGP 9.3 以下**：release 里要有 `isMinifyEnabled = true`、`isShrinkResources = true`，并使用 `getDefaultProguardFile("proguard-android-optimize.txt")`（不是不带 optimize 的那个）。可以建议升级到 9.3 用新 DSL。
- **R8 完整模式**：AGP 8.0 起默认开启，`gradle.properties` 里不应出现 `android.enableR8.fullMode=false`；8.0 以前要显式设为 true。
- **优化后的资源压缩**：AGP 8.12、8.13 需要 `android.r8.optimizedResourceShrinking=true`，9.0 起默认开启。

## 2. 常见的多余或有害规则

| 规则 | 问题 | 改法 |
|------|------|------|
| `-dontshrink`、`-dontobfuscate`、`-dontoptimize` | 全局关掉优化 | 删除，必要时换成针对具体类的窄规则 |
| `-keep class !com.example.** { *; }` 这类取反规则 | 匹配到除某包外的所有类，等于全关 | 删除 |
| 保留 Activity、Service、View、Fragment 子类 | AAPT2 已为清单里声明的组件和 XML 里引用的类生成规则；AndroidX 自带反射所需规则 | 删除。只有被反射访问的类才需要规则 |
| `-keep class androidx.**`、`kotlin.**`、`kotlinx.**` | 这些库自带消费者规则，手写的更宽 | 删除 |
| 整包保留数据模型（`-keep class com.x.models.** { *; }`） | 阻止删除未用代码、方法和混淆 | Gson 2.11 起自带规则会保留 `@SerializedName` 字段：给字段加注解、升级到 2.11+ 后删掉；没有无参构造的类留一条窄规则 |
| 保留 Gson 的 `TypeAdapter`、`TypeToken`、`internal` 包 | 库已覆盖，且阻止删掉没用的适配器 | 删除 |
| 保留 Retrofit 或依赖它的接口 | Retrofit 2.10 起自带规则（2.9 已覆盖接口注解） | 删除 |

通用判断：一条规则如果是为某个库写的，先看那个库的版本是否已经自带消费者规则；如果是为自己的代码写的，问"这个类是被反射、JNI 或序列化访问的吗"，不是就不需要。

## 3. 量化分析

需要按每条规则对包体积的影响打分时，使用官方 r8-analyzer 技能：AGP 9.3+ 用 `./gradlew :app:analyzeReleaseR8Config` 生成报告，再用该技能自带的脚本转换和分析（需要 Python 和 protobuf 6.33.4+）。KnifelfSkill 不复制这些脚本，需要时安装官方技能（见 `ks-android`）。

## 报告格式

按"配置问题""可删除的规则""可收窄的规则"分组，每条写：文件和规则原文、为什么多余或过宽、建议怎么改、需要的前提（比如先升级某个库）。没有发现的分组省略。不输出解释 R8 好处的套话。

## 来源

提炼自 [android/skills](https://github.com/android/skills) 的 `performance/r8-analyzer` 及其 references（Google LLC，Apache-2.0），用中文重写。
