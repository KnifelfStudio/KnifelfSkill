---
name: ks-android-compose-perf
description: Jetpack Compose 性能诊断与优化。界面卡顿、掉帧、滚动不流畅、重组太多、要审查或优化 Compose 代码的性能时使用：按状态与稳定性、布局测量、懒加载列表、动画、副作用与线程、绘制、自定义 Modifier 七类逐项检查。包含很多和直觉相反的规则（比如不要给集合模型加 @Stable）。提炼自 Google 官方 android/skills 的 jetpack-compose-performance。Use for Compose jank, recomposition and performance work.
---

# Compose 性能

先确认前提，再按七类逐项扫，每个 `@Composable`、每条 modifier 链、每个懒加载列表的数据模型都要过一遍，不要找到第一个问题就停。改完用 `ks-verify`：性能结论以基准测试或 trace 为准，不以重组次数为准。

## 0. 前提（不满足就先修这个）

1. **只测 release 包**：debuggable 包的 ART 校验会严重拖慢运行，测出来的数字没有意义。
2. **开着 R8**：它会优化字节码和协程调度（见 `ks-android-r8`）。
3. **有 Baseline Profile**：覆盖冷启动和主要滚动页面。

## 1. 状态、快照和稳定性

- **把高频状态的读取推迟到后面的阶段**：用 lambda 版本的 modifier（`Modifier.offset { }`、`Modifier.graphicsLayer { }`），让读取发生在布局或绘制阶段，而不是组合阶段。
- **禁止反向写入**：一个状态在本轮组合里已经被读过，就不要再写它，也不要在布局或绘制阶段写组合阶段读过的状态。会导致首帧跳动、卡顿和无限重组。注意：在组合函数开头先写后读不算反向写入。
- **不要多包一层状态**：`var p by remember { mutableStateOf(Path()) }; p = vm.getPath()` 这种立刻覆盖的写法只是白占槽位，改成普通 `val`，或直接在 `drawWithCache` 里读。
- **`remember` 的 key 要写全**：块里用到的参数和变量都要作为 key。`remember` 有成本（占 key 数加一个槽位，每次重组比较 key），只在分配很重或需要保持对象身份时用。包 `derivedStateOf` 时不要拿 `state.value` 当 key。
- **`computedStateOf` 和 `derivedStateOf`**：Compose 1.13 及以上，简单条件判断（如 `scrollState.value > 0`）用 `computedStateOf`，失效更快；更低版本用 `remember { derivedStateOf { } }`。`derivedStateOf` 留给计算很重、会被多次读取的场景。
- **简单表达式用普通 getter**，不要套 `derivedStateOf`。
- **同步派生代替异步**：观察 Compose 状态的 `produceState` + `snapshotFlow`，改成同步的 `derivedStateOf`（或 `computedStateOf`）。
- **重复读取先存局部变量**；`SnapshotStateList` 要反复遍历时先 `toList()`。
- **不要在属性 setter 里读 Compose 状态**。

### 稳定性：跳过重组不是免费的

- 开启强跳过模式（Strong Skipping）后，参数即使不稳定（包括普通 `List`），只要引用相同（`===`）就会跳过。
- **不要给含集合（`List`、`Set`、`Map`）的模型加 `@Stable`、`@Immutable`，也不要把 `List` 换成 `ImmutableList`**：这会把比较从 O(1) 的引用比较变成 O(N) 的 `equals()`，比重组本身还贵。
- 已有的 `@Stable`/`@Immutable`：只有同时满足"用于懒加载列表的数据源"和"数据量大或嵌套很深"时才建议移除，其他情况不动、不报。
- 只有编译器推断不出稳定性（类来自非 Compose 模块或是接口），而且数据源每次都生成新对象（如 Room、MVI），并且类小、扁平、没有集合时，才加 `@Stable`/`@Immutable`。只含 `val` 基本类型和 `String` 的 data class 本来就被推断为稳定，不要再加注解。
- 与其强求跳过，不如让组合函数本身便宜：推迟状态读取，并用基准测试验证。

## 2. 布局和测量

- 不用 `onGloballyPositioned`：看可见性用 `Modifier.onVisibilityChanged`，拿本地位置用 `onPlaced` 或 `onLayoutRectChanged`，`Modifier.Node` 里按需调 `requireLayoutCoordinates()`。
- 浮层（标签、提示）跟着某个组件走时，写一个自定义 `Layout` 同时测量和摆放两者，不要把坐标存进状态再用 `offset` 摆，那会慢一帧还多一次组合。
- 动态偏移用 `Modifier.offset { IntOffset(...) }`。
- 去掉多余的包装 `Box` 和装饰用的 `Canvas`，直接用 modifier 或 `drawBehind`。
- 热路径和列表项里不用 `BoxWithConstraints`、`SubcomposeLayout`。
- 慎用固有尺寸测量，不要层层嵌套。

## 3. 懒加载列表（只适用于 LazyColumn、LazyRow、LazyGrid）

- **每个 item 都要给基本类型的 `key` 和 `contentType`**，漏掉 `contentType` 会让滚动时无法复用组合槽位。
- 不要在 item 里 `list.indexOf(item)`，改用 `itemsIndexed`。
- 选中状态用 `mutableStateOf(emptySet())`、`mutableStateSetOf()` 或 Map，O(1) 查询；给叶子组件传 `isSelected: () -> Boolean`。
- `LocalContext.current` 这类 CompositionLocal 在父级读一次，再作为参数往下传，不要每个 item 读一次。
- 共享 Flow 在列表外收集一次，不要每个可见 item 调 `collectAsStateWithLifecycle()`。
- 1 到 10 个固定的小列表直接用 `Column`/`Row` 加循环，省掉懒加载开销。
- 不要在 item 里用 `LaunchedEffect(Unit)` 记曝光（预取的 item 会误报），用 `onVisibilityChanged` 加停留时长。
- 列表项里的共享元素转场，等 item 可见后再挂 `sharedBounds`/`sharedElement`。

## 4. 动画

- 透明度、缩放、旋转、颜色在 `Modifier.graphicsLayer { }` 里读，直接进绘制阶段。
- 偏移用 `Modifier.offset { }`；尺寸动画用 `Modifier.layout { }` 动约束，或在 `LookaheadScope` 里用 `animateBounds`，不要 `Modifier.size(animatedDp)`。
- 自定义组件接收 `() -> Float` 这样的 lambda，而不是动画后的值。
- 自定义 Modifier 里的动画：`Animatable` 作为 `Modifier.Node` 的成员，在 `onAttach()` 里用节点的 `coroutineScope` 启动。

## 5. 副作用、生命周期和线程

- 组合函数主体里不直接做副作用，放进 `SideEffect`、`LaunchedEffect` 或事件回调。
- 同步操作不用 `LaunchedEffect`，也不要用空 `onDispose {}` 的 `DisposableEffect` 凑数，改用 `SideEffect`（1.12 起支持 key；更低版本用 remember 的持有者自己记 key）。
- 重分配（日期格式化器、复杂 Path）和排序过滤这类计算用 `remember` 缓存。
- 多个 `LaunchedEffect(Unit)` 合成一个，里面再 `launch`。
- 动画和滚动期间不要频繁改变 `LaunchedEffect` 的 key，取消协程有成本。
- 阻塞 I/O、解析、数据库放到 `withContext(Dispatchers.IO)`，可以配合 `produceState`。
- 会在后台产生工作的 Flow 用 `collectAsStateWithLifecycle()`；轻量的内存 StateFlow 用 `collectAsState()` 即可。
- 系统监听和 `BroadcastReceiver` 在页面级用 `DisposableEffect` 注册一次。
- 回调可能为空时先判空再启动副作用。
- 长期运行的协程引用了参数或回调，用 `rememberUpdatedState` 防止拿到旧值。
- 用 `LaunchedEffect` + `delay()` 代替 `Handler.postDelayed` 和 `TimerTask`。

## 6. 绘制

- 用 `Modifier.drawWithCache` 缓存 `Path`、`Paint`、`Brush`。
- 网络图片用 Coil 的 `AsyncImage`，本地图用 `painterResource`，不要直接用 `Image` 自己加载。
- `RuntimeShader`、`ShaderBrush` 在组合里 remember；尺寸相关的 uniform 在 `drawWithCache` 里更新，每帧变化的在 `onDrawBehind` 里更新。
- 热循环里用 `Path.rewind()` 而不是 `reset()`。
- 避免 `Pair`、`Triple`、`HashSet<Long>` 这类装箱集合，用 `MutableLongSet` 和 `packInts`。

## 7. 自定义 Modifier

把旧的 `Modifier.composed { }` 迁到 `ModifierNodeElement` + `Modifier.Node`（需要委托给子节点时用 `DelegatingNode`），通过 `DrawModifierNode`、`LayoutModifierNode`、`SemanticsModifierNode`、`CompositionLocalConsumerModifierNode` 等能力接口实现，免掉每个节点的子组合开销并能复用节点。

## 报告格式

每条：`文件:行` — 属于哪一类 — 为什么慢（触发了哪个阶段、多频繁）— 改法（给出改后的关键代码）。没有基准数据时说明是静态推断。

## 来源

提炼自 [android/skills](https://github.com/android/skills) 的 `jetpack-compose/jetpack-compose-performance` 及其 references（Google LLC，Apache-2.0），用中文重写。
