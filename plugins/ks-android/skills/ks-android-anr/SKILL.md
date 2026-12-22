---
name: ks-android-anr
description: Android ANR 风险审计和 ANR 堆栈诊断。扫描代码里阻塞主线程的风险，或分析 ANR traces、堆栈转储、Play 控制台 ANR 报告时使用。不用于普通崩溃、掉帧或一般 CPU 性能分析。提炼自 Google 官方 android/skills 的 anr-audit-and-fix。Use for ANR audits and ANR trace triage.
---

# ANR 审计与诊断

按用户的请求选一条路。两条路都遵守 `ks-debug` 的铁律：没有证据不下结论。

## 路线 A：静态审计代码里的 ANR 风险

一个候选只有通过第 2、3、5 步才算发现（第 4 步有自己的证明方式）。

**第 1 步 列候选**

- 阻塞原语和锁：`runBlocking`、阻塞的 Future、Latch、`synchronized` 等待、`Thread.sleep`、RxJava 的 `blocking*`、和后台线程争用的锁。
- 同步 I/O 或重计算：网络、磁盘、文件、数据库读写（`SharedPreferences.Editor.commit()`、`ContentResolver.query`、非 suspend 的 DAO 调用）、位图解码、大 JSON/XML 解析、`MediaPlayer.prepare()`、无上界的循环。
- 同步 IPC 或很慢的组件生命周期：跨进程 Binder 或 ContentProvider 调用；在 `Application`、`Activity`、`Service`、`BroadcastReceiver`、`ContentProvider` 的生命周期回调里做重活。
- 在后台线程修改已挂到窗口上的 View（第 4 步）。

**第 2 步 证明它在哪个线程执行（必做）**

- 看外层作用域：`lifecycleScope`、`viewModelScope` 默认在主线程；看 Rx 调度器、Executor、Handler；ContentProvider 的 query 跨进程时在 Binder 线程，同进程时在调用方线程。
- 线程取决于调用方时，往上追一到两层调用者，写出验证过的调用链。
- 监听器和回调要确认是谁在哪个线程分发的。
- 证明不了在主线程（或被同步等待的 Binder 线程）上，就列为"线程未确认"并排除。

**第 3 步 证明它真的会阻塞**

- 已有初值的内存数据读取会立即返回：`StateFlow.value`、对 `StateFlow` 或 `replay >= 1` 的 `SharedFlow` 调 `first()`、已有初值的 `BehaviorSubject`/`BehaviorRelay` 的 `blockingFirst()`。先看数据源怎么初始化的再判断。
- 挂起不是阻塞：suspend 函数、`delay`、协程的 `Mutex`/`Semaphore` 不占线程。
- `runBlocking` 只阻塞调用它的线程；在后台线程里调用，除非主线程在等这个后台线程，否则不会卡主线程。
- 一次性、不在循环和热路径上的几十到一百毫秒左右的等待只会掉几帧，不算 ANR 发现，最多列在排除项里。
- 主线程上的阻塞原语，但里面目前只做内存操作：算 LOW，写清楚今天为什么不卡、什么改动会让它卡。

**第 4 步 后台线程改 View：同步屏障泄漏**

在后台线程修改已挂载的 View，不只是可能抛 `CalledFromWrongThreadException`，还会造成 ANR：`invalidate()` 一路走到 `scheduleTraversals()` 时不做线程检查，后台线程和主线程并发进入后会互相覆盖同步屏障的 token，留下一个永远不会被移除的同步屏障，主线程的同步消息全部饿死（Android 17 修复了这个竞态，16 及以下仍然有）。在后台创建或配置还没挂载的 View 不会触发。

- 查找：`Dispatchers.Default`/`IO` 协程、后台 Rx 调度器、线程池、以及在工作线程回调的网络、图片加载、媒体、传感器、Binder 监听器里对 View 或 Adapter 的修改。
- 检测手段：Android 17 的 `View#registerCalledFromWrongThreadListener`（需 compileSdk 37 并判断 SDK 版本）；debug 包上 `adb shell am compat enable ENFORCE_THREAD_CHECKS_ON_VIEW_ROOT_IMPL_APIS <包名>`；Robolectric 单测加 `-Drobolectric.enforceViewMethodsCalledOnMainThread=true`。
- 修法：在根作用域修正线程。协程在主线程启动，只把慢的 I/O 和计算包进 `withContext(Dispatchers.IO/Default)`；线程池和回调先在主线程做完 UI 读写再提交后台任务，或者让上游在主线程交付结果。

**第 5 步 归属和定级**

- 只报阻塞语句或越线程 View 修改出现在本文件里的问题。如果是外部调用方在本文件定义的回调里自己阻塞，归给那个文件。
- HIGH：启动、生命周期、输入等主路径上的主线程 I/O 或长等待，或后台修改已挂载 View。
- MEDIUM：次要路径上的主线程阻塞，或几百毫秒级的有界卡顿。
- LOW：今天只做内存操作的潜在隐患，或只会被外部进程调到的 Binder 线程阻塞。

**输出**：第一行给结论（`ANR 风险：有（最高 HIGH）` 或 `ANR 风险：本文件未发现`）；每条发现写行号、执行线程和调用链、为什么阻塞、级别、改法；最后一行一条列出排除的候选和原因。

## 路线 B：根据 ANR 堆栈诊断

**先做三项上下文检查**

1. 转储的进程（`--- pid N` 和 `Cmd line:`）是否就是 ANR 的那个进程。`Input dispatching timed out` 常常不带包名，记为未知，不要因此放弃。
2. 抓取是否及时：ANR 时间和转储时间差很多，或者 Android 15+ 的 Debug Store 记录了一条刚结束的慢 `LooperMsg` 而主线程此刻在 `nativePollOnce` 空闲，就是"延迟快照"。这时主线程堆栈不代表卡住时的状态，**不能据此说没问题**，也不能误判成同步屏障泄漏。
3. 用户是否感知：输入超时的 ANR，以及前台进程的任何组件 ANR，都是用户可见的。

**只给一个主结论**，按顺序判断，命中就停，次要因素写进"促成因素"：

1. `APP_DEFECT`（应用代码问题）：卡住的线程（主线程；ContentProvider ANR 看 binder 线程；广播看处理它的 Handler 或 `goAsync()` 线程）上有应用自己造成的阻塞：直接 I/O 或重计算、同步等待（`Future.get()`、Latch、同步初始化 SDK、可避免的同步 Binder 调用）、持锁者正在执行应用代码的锁等待、死锁、或第 4 步的同步屏障泄漏。即使等待的工作是因为应用自己占满 CPU 或 GC 才变慢，也算这一类。
   - 例外：持锁的线程（或 GC 线程）本身被外部负载饿着，而且**设备确实已经饱和**，才往下看。CPU 有余量但应用把持锁线程的优先级设得比主线程低很多，这是应用自己造成的优先级反转，仍算 `APP_DEFECT`。
2. `APP_RESOURCE_OVERLOAD`（应用自己把资源耗尽）：设备 CPU、内存或 I/O 饱和，而且本应用是主要消耗者（CPU 占比最高并伴随大量缺页、GC 抖动、成百上千个线程）。
3. `EXTERNAL_BOTTLENECK`（外部瓶颈，应用是受害者）：前两条都不成立，其他进程或内核占满资源，本应用 CPU 占比很低也没有自身阻塞。**这种情况不提出任何应用代码修改。**

**常见模式**

- 主线程在 `nativePollOnce` 或在渲染 VSYNC：先排除全部线程被 cgroup 冻结（外部）、延迟快照；`goAsync()` 没调 `finish()`、`JobService` 超时、`SHORT_SERVICE` 超时没 `stopSelf()` 属于"异步生命周期超时"，必须在堆栈或 Debug Store 里有证据才能下这个结论。
- 同步屏障泄漏确认：抓到后台线程正在改 View；或者主线程在 `doFrame -> doTraversal` 渲染帧，同时有同步消息在饿着、后台线程在空转。后台线程已经退出时不能只靠排除法，需要渲染仍在继续的佐证。
- 主线程 `Blocked` 在锁上：去看持锁的线程在做什么，修法取决于持锁线程的工作。
- 找不到 `tid=1`：在 `(not attached)` 里找 `sysTid == PID` 的那个线程。
- 没有 Java 堆栈：看内核等待通道。主线程在磁盘等待且应用 CPU 很低 → 外部；主线程和一批工作线程都停在 `futex_*` 且应用在吃 CPU → 应用锁争用；应用占满 CPU 但没有 futex 队列 → 应用资源过载。
- ART 自带的 `Signal Catcher` 线程停在 `sigtimedwait` 是正常的，不要单独报。

## 来源

提炼自 [android/skills](https://github.com/android/skills) 的 `performance/anr-audit-and-fix` 及其 references（Google LLC，Apache-2.0），用中文重写。
