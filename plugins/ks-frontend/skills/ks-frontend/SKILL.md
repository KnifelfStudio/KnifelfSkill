---
name: ks-frontend
description: KnifelfSkill 前端扩展包的入口。在 Web 前端项目（有 package.json 且用 React、Next.js、Vue、Svelte、Angular 或原生 HTML/CSS/JS）里写页面、组件、样式、测试、调试、验证或审查时先加载它：它告诉你通用流程在前端怎么落地，以及该接着加载哪个前端专项技能（React 性能、界面质量审查、组件设计）。Use for any frontend, React, Next.js, Vue or CSS work.
---

# 前端扩展入口

流程仍按通用技能走（ks-clarify、ks-plan、ks-tdd、ks-debug、ks-verify、ks-review）。这里只说前端上的落地方式，以及什么时候转到专项技能。项目已有的约定优先。

## 专项技能

| 情况 | 加载 |
|------|------|
| React/Next.js 的数据获取、包体积、首屏、重渲染性能 | `ks-frontend-react-perf` |
| 审查或编写页面时检查可访问性、表单、动画、国际化等界面质量 | `ks-frontend-ui-review` |
| 组件属性越来越多、设计组件库或组件 API | `ks-frontend-components` |

## 动手前先看

`package.json` 的框架、构建工具（Vite、Next、Webpack）、包管理器（看锁文件：pnpm、yarn、npm、bun）、状态管理、样式方案（CSS Modules、Tailwind、CSS-in-JS）、组件库，以及项目里已有的组件和 hooks。新代码跟着项目现有的选择走，用项目的包管理器。

## 定位代码

用 `ks-locate` 的 ksgraph 查。前端常用的入口：

- **页面**：文件路由（Next.js 的 `app/**/page.tsx`、`pages/`）按路径找；路由表（`<Route path=`、`createBrowserRouter`）用 `explore "/那个路径"`。
- **界面文字**：`explore "那段文字"`；用了 i18n 时先找到 key，再 `explore "key"` 找组件。
- **组件**：`explore 组件名` 看定义和谁在用它，顺着引用找到父组件；CSS 类名用 `explore "类名"` 按字面搜。
- **状态和请求**：`explore` store、hook（`useXxx`）或接口路径，找到读写它的组件。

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

装了界面扩展包时，视觉风格和"AI 味"问题（配色、渐变、emoji 图标、字号层级、模板化布局）交给 `ks-ui-review`，本包只看平台实现。

界面相关的改动先过一遍 `ks-frontend-ui-review`，React 代码再对照 `ks-frontend-react-perf` 的前两类（请求瀑布、包体积）。另外看：请求竞态（后发先至）、列表 key 用下标、用到的 API 是否在项目声明支持的浏览器里可用、加载/空/错误三种状态是否都处理了。

## 安全底线（前端）

- 不用 `innerHTML`、`dangerouslySetInnerHTML`、`v-html` 渲染不可信内容，必须用时先清洗。
- 不把密钥放进前端代码或以 `VITE_`、`NEXT_PUBLIC_` 开头的环境变量。
- 令牌优先放 HttpOnly Cookie；放 localStorage 要说明风险。
- 外链 `target="_blank"` 带 `rel="noopener noreferrer"`；跳转地址来自用户输入时做白名单校验。
- 前端校验只是体验，后端必须再校验一次。

## 来源

专项技能提炼自 [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)（Vercel，MIT），各技能末尾注明了具体出处。
