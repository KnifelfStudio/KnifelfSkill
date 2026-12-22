---
name: ks-frontend-components
description: React 组件设计的组合模式：用组合代替布尔属性、复合组件、Provider 封装状态、显式变体组件、children 优先于 render props，以及 React 19 的 API 变化。重构属性越来越多的组件、设计可复用组件库或组件 API 时使用。提炼自 Vercel 的 vercel-labs/agent-skills 中 composition-patterns。Use for React component API design.
---

# React 组件组合模式

目标是组件 API 随需求增长时不失控。和七步阶梯不冲突：只有一个用法的组件不要提前抽象，等第二、第三个变体出现、布尔属性开始堆积时再用这些模式。

## 1. 架构（影响高）

- **不要靠加布尔属性定制行为**。`<Composer isThread isEditing showAttachments />` 这种属性组合会指数级膨胀，每个组合都要测。改成组合：调用方拼装自己需要的部分。
- **复杂组件做成复合组件**：父组件通过 context 共享状态，子组件（`Composer.Input`、`Composer.Submit`）各管一块，调用方自由组合和排列。

## 2. 状态管理（中）

- **只有 Provider 知道状态怎么管理**：子组件通过统一接口读写，不关心背后是 `useState`、全局 store 还是服务端同步。换实现时子组件不用动。
- **context 接口分三部分**：`state`（数据）、`actions`（操作）、`meta`（引用、配置等），方便替换实现和测试。
- **兄弟组件要共享的状态提升到 Provider**，不要通过 ref 或回调互相同步。

## 3. 实现模式（中）

- **用显式的变体组件代替布尔模式**：`<ThreadComposer />`、`<EditComposer />` 各自组合好需要的部分，比一个带 `mode` 开关的大组件更好读、更好测。
- **组合用 children，不用 `renderHeader` 这类 render props**；只有需要把子组件的数据回传给调用方时才用 render props。

## 4. React 19（仅 React 19 及以上）

- 不再需要 `forwardRef`，`ref` 直接作为普通属性传。
- 用 `use(Context)` 代替 `useContext(Context)`，它还能在条件分支里调用。

## 测试

组合后的每个变体组件写一个行为测试（Testing Library 按角色和文字查找），不再需要为布尔属性的每种组合写测试，这正是测试求精的好处。

## 来源

提炼自 [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) 的 `skills/composition-patterns`（Vercel，MIT），用中文重写。
