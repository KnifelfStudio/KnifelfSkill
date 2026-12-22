---
name: ks-frontend
description: KnifelfSkill 的前端扩展包。在 Web 前端项目（有 package.json 且用 React、Vue、Svelte、Angular 或原生 HTML/CSS/JS）里写页面、组件、样式、测试、调试、验证或审查时使用，补充通用技能的前端做法：组件测试、可访问性、性能、浏览器兼容和前端安全。Use for frontend, React, Vue, CSS, browser work.
---

# 前端扩展

这份技能只补充平台做法，流程仍按通用技能走（ks-clarify、ks-plan、ks-tdd、ks-debug、ks-verify、ks-review）。项目已有的约定优先于这里。

## 动手前先看

`package.json` 的框架、构建工具（Vite、Next、Webpack）、包管理器（看锁文件：pnpm、yarn、npm、bun）、状态管理、样式方案（CSS Modules、Tailwind、CSS-in-JS）、组件库，以及项目里已有的组件和 hooks。新代码跟着项目现有的选择走，用项目的包管理器。

## 七步阶梯的前端版

- 先用平台：原生表单校验、`<dialog>`、`<details>`、CSS（`:has()`、容器查询、`gap`）、`Intl` 格式化、`fetch`、`URLSearchParams`、`structuredClone`。
- 项目的组件库已有的组件优先于原生控件，原生控件优先于新装的库。
- 不为几行代码装依赖（日期格式化、深拷贝、防抖这类先看平台和现有依赖）。
- 能由已有状态算出来的值不存成新状态；没有共享需求就不上全局状态。

## TDD 与测试求精

- 纯逻辑（格式化、校验、数据转换）用 Vitest 或 Jest 做单元测试，表驱动：`it.each` 一张表覆盖所有边界。
- 组件用 Testing Library，按用户能感知的方式找元素（`getByRole`、`getByLabelText`），断言用户看到的结果，不测内部 state 和实现细节。
- 网络用 MSW 之类在网络层拦截，不 mock 自己的 fetch 封装。
- 端到端（Playwright、Cypress）只留给少数关键流程，比如登录、下单。
- 快照测试只用于确实稳定的小输出，不对整页拍快照。

## 调试

- 先看浏览器控制台的完整报错和 Network 面板的请求与响应，再看框架的开发者工具。
- 水合不一致（SSR）：找服务端和客户端渲染结果不同的地方，常见是时间、随机数、`window` 判断。
- 样式问题在开发者工具里看计算后的样式和层叠来源，不靠加 `!important` 解决。
- 只在生产构建复现：检查环境变量、tree-shaking、代码分割和缓存。

## 验证命令

按 `package.json` 里实际有的脚本跑，以退出码为准：

```bash
pnpm test        # 或 npm test / yarn test，按锁文件选
pnpm lint
pnpm typecheck   # 或 tsc --noEmit
pnpm build
```

改了界面就在浏览器里实际打开看一眼，并说明看了哪些页面和状态。

## 审查时额外看

1. **可访问性**：可点击的元素是 `button` 或 `a` 而不是 `div`；表单控件有 label；图片有 alt；能用键盘操作；焦点可见；颜色对比度够。
2. **状态和副作用**：effect 依赖不全或多余；请求竞态（后发先至）；组件卸载后还在 setState；列表 key 用了下标。
3. **性能**：不必要的重复渲染、首屏加载的大依赖、没有懒加载的大图、长列表没有虚拟化（数据量真的大时）。
4. **兼容**：用到的 API 是否在项目声明支持的浏览器里可用。
5. **加载、空、错误三种状态**都处理了吗。

## 安全底线（前端）

- 不用 `innerHTML`、`dangerouslySetInnerHTML`、`v-html` 渲染不可信内容，必须用时先清洗。
- 不把密钥放进前端代码或以 `VITE_`、`NEXT_PUBLIC_` 开头的环境变量。
- 令牌优先放 HttpOnly Cookie；放 localStorage 要说明风险。
- 外链 `target="_blank"` 带 `rel="noopener noreferrer"`；跳转地址来自用户输入时做白名单校验。
- 前端校验只是体验，后端必须再校验一次。
