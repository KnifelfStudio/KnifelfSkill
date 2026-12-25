# kkfrontend 依据清单

查证日期：2026-12-25。结论的含义见 [README.md](README.md)。

## kkfrontend

| 说法 | 结论 | 依据 |
|------|------|------|
| 外链都要加 rel="noopener noreferrer" | 有误，已改 | Chrome 88、Firefox 79、Safari 12.1 起已默认 noopener（MDN 兼容数据）；noreferrer 只在要隐藏来源时用 |
| VITE_ 和 NEXT_PUBLIC_ 会进前端包 | 属实 | Vite、Next.js 文档 |
| :has、容器查询、dialog、structuredClone 可用 | 属实 | web-features：均已进入 Baseline |
| 单元测试写死 Vitest 或 Jest | 分库或版本，已补 | 改成用项目已有的 |
| 测试分层、审查清单 | 约定，不是事实 | 流程选择 |

## kkfrontend-react-perf

| 说法 | 结论 | 依据 |
|------|------|------|
| 滚动监听要加 passive | 有误，已改 | scroll 本来就不能取消，加了没用；该加的是 touch 和 wheel（MDN） |
| 不从桶文件导入 | 分库或版本，已补 | Next.js 13.5+ 有 optimizePackageImports，保持普通写法；有的库深路径没有类型。已按打包工具分 |
| 手写 memo、useMemo、提升静态 JSX | 分库或版本，已补 | 开了 React Compiler 就不需要（react.dev） |
| Activity、useEffectEvent、资源提示、use、after() | 分库或版本，已补 | 分别要 React 19.2、19.2、19、19 和 Next 15.1，已列表 |
| 跨请求缓存写成 LRU | 分库或版本，已补 | Next 16 用 use cache，之前用 unstable_cache，其他框架用自己的 |
| 请求去重写成 SWR | 分库或版本，已补 | 改成用项目已有的 TanStack Query、SWR、RTK Query 等 |
| React.cache 只在服务端组件里有效；渲染期间相同的 fetch 会自动去重 | 属实 | react.dev、Next.js 文档 |
| requestIdleCallback | 分库或版本，已补 | Safari 正式版没有，补上退路 |
| content-visibility、toSorted | 分库或版本，已补 | Safari 26 / 2023 年中起才有，已写明 |
| {count && <Badge/>} 在 0 时显示 0 | 属实 | 实测 React 19.3.1 |
| Server Action 是公开入口，要在函数里鉴权 | 属实 | Next.js 文档 |
| RSC 按引用去重，重复数据别换引用再传 | 没依据，已删或改口 | 只有上游技能这么写，已删（Vercel） |
| 动画放在外层 div 而不是 SVG、减少坐标精度、循环里缓存属性 | 没依据，已删或改口 | 只有上游技能这么写，已删（Vercel） |

## kkfrontend-components

| 说法 | 结论 | 依据 |
|------|------|------|
| React 19 里 ref 可直接当属性传、use 可在条件里读 Context | 属实 | react.dev |
| 19 以下怎么办 | 分库或版本，已补 | 补上：18 及以下继续用 forwardRef 和 useContext |
| "布尔属性的组合指数增长，每个都要测试" | 没依据，已删或改口 | 改成事实：每多一个就翻倍 |
| 组合优于布尔属性、Provider 分层 | 约定，不是事实 | Vercel 技能的设计取舍 |

## kkfrontend-ui-review

| 说法 | 结论 | 依据 |
|------|------|------|
| 各条规则和 Vercel 的 Web Interface Guidelines 一致 | 属实 | web-interface-guidelines 434b7f9 逐条对过 |
| 其中不少是 Vercel 的约定，不是标准（超过 50 项就虚拟化、省略号写法等） | 约定，不是事实 | 已在技能里写明，项目规范优先 |
| 新 CSS 特性 | 分库或版本，已补 | 补上：先看项目支持的浏览器再判缺陷 |
| "P0 = 不满足 WCAG AA" | 有误，已改 | 见 kkui-review，改成和它同一套 |
