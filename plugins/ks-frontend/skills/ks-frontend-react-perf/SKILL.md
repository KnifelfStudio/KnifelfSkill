---
name: ks-frontend-react-perf
description: React 与 Next.js 性能规则，按影响从大到小排：消除请求瀑布、包体积、服务端性能、客户端数据获取、重渲染、渲染、JS 性能、进阶模式。写、审查或重构 React/Next.js 代码，做数据获取、优化首屏或包体积时使用。提炼自 Vercel 的 vercel-labs/agent-skills 中 react-best-practices。Use for React/Next.js performance work.
---

# React / Next.js 性能

按优先级从上往下查，前两类影响最大。写新代码时把它们当默认做法；审查时用 `ks-review` 的格式报，每条写清违反了哪条规则。项目不是 Next.js 时跳过只对 Next.js/RSC 成立的规则。

## 1. 消除瀑布（最关键）

- **便宜的同步条件先判断**：`if (await getFlag() && cond)` 改成先判断 `cond`，不满足就不必等远程结果。
- **await 放到真正用到的分支里**，不要在函数开头统一 await 再分支。
- **互不依赖的异步操作并行**：`Promise.all`。
- **部分依赖时尽早启动**：B 依赖 A、C 不依赖时，不要先 `Promise.all([A, C])` 再等 B；让 C 和 B 同时跑（可以用 better-all 这类按依赖自动调度的工具，或手动先拿到 promise）。
- **API 路由里早启动、晚等待**：先把各个 promise 发出去，最后再 await。
- **用 Suspense 边界流式输出**，慢的部分不阻塞整页。

## 2. 包体积（最关键）

- **不从 barrel 文件（index 再导出）导入**，直接导入具体模块。
- **导入和文件路径要能静态分析**：用显式映射表或字面量路径，不要把路径藏在变量里拼，否则构建工具会打进一大片文件。
- **重组件动态导入**（`next/dynamic` 或 `import()`）；功能开启时才加载对应模块。
- **分析、日志等第三方脚本在水合之后再加载**。
- **悬停或聚焦时预加载**下一步要用的模块，提升感知速度。

## 3. 服务端性能（高）

- **Server Action 和 API 路由一样要在函数内部做鉴权和授权**，它们是公开端点（安全底线）。
- 同一请求内去重用 `React.cache()`；跨请求缓存用 LRU。
- **不要用模块级可变变量存请求数据**：服务端渲染会在同一进程里并发，数据会串到别的用户。
- 传给客户端组件的数据尽量少；同一份数据不要以不同引用传两次（RSC 按引用去重），排序、过滤放到客户端做。
- 字体、logo 这类静态 I/O 提到模块级。
- 调整组件结构让数据获取并行；嵌套获取在 `Promise.all` 里按条目串起来。
- 不阻塞响应的工作（日志、统计）放进 `after()`。

## 4. 客户端数据获取（中高）

- 用 SWR 一类工具自动去重请求。
- 全局事件监听器去重；滚动、触摸监听用 `{ passive: true }`。
- localStorage 的 key 带版本号，只存需要的字段，读写包 try/catch，不存敏感数据。

## 5. 重渲染（中）

- 只在回调里用的状态不要订阅，在回调里再读。
- 能在渲染时算出来的值直接算，**不要用 effect 同步派生状态**；订阅派生出来的布尔值而不是原始值。
- 交互逻辑放在事件处理函数里，不要放进 effect。
- effect 依赖用基本类型；一个 hook 里不相关的依赖拆开。
- `setState` 依赖旧值时用函数式写法，回调可以保持稳定。
- 昂贵初始值传函数给 `useState`。
- 昂贵的部分抽成 memo 组件；非基本类型的默认参数提到组件外；简单的基本类型计算不要包 `useMemo`。
- **不要在组件内部定义组件**。
- 非紧急更新用 `startTransition`；输入要跟手时用 `useDeferredValue` 推迟昂贵渲染。
- 高频变化但不影响界面的值放 ref。

## 6. 渲染（中）

- 条件渲染用三元表达式：`{count && <Badge/>}` 在 count 为 0 时会渲染出 "0"。
- 长列表用 `content-visibility: auto`；静态 JSX 提到组件外。
- SVG 动画套一层 div 去动；降低 SVG 坐标精度。
- 依赖 localStorage/Cookie 的内容（主题等）用一段同步内联脚本在水合前改 DOM，避免 SSR 报错和闪烁；预期内的不一致才用 `suppressHydrationWarning`。
- 频繁切换显示的昂贵组件用 `<Activity>` 保留状态。
- 加载状态优先用 `useTransition`；用 React DOM 的资源提示预加载；`<script>` 加 `defer` 或 `async`。

## 7. JavaScript 性能（中低）

- 样式改动合并成一次（切 class 或 `cssText`）。
- 反复查找时先建 `Map`/`Set`；循环里缓存属性访问和函数结果；缓存 storage 读取。
- 多个 `filter`/`map` 合成一次遍历，或用 `flatMap`。
- 比较前先比长度；尽早 return；正则提到循环外。
- 求最大最小值用一次循环而不是排序；需要不可变排序用 `toSorted()`。
- 非关键工作放进 `requestIdleCallback`。

## 8. 进阶（低）

- `useEffectEvent` 返回的函数不要放进 effect 依赖数组。
- 事件处理函数存在 ref 里，或用 useLatest 模式保持回调稳定。
- 应用级初始化每次加载只做一次。

## 来源

提炼自 [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) 的 `skills/react-best-practices`（Vercel，MIT），用中文重写，规则分类和优先级沿用原作。
