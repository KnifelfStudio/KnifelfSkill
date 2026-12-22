---
name: ks-frontend-ui-review
description: 界面质量审查清单：可访问性、焦点、表单、动画、排版、内容溢出、图片、性能、URL 状态、触摸、安全区、深色模式、国际化、水合安全、文案。写或审查页面和组件、用户说"看看我的 UI""检查可访问性""审查交互体验"时使用。提炼自 Vercel 的 Web Interface Guidelines（vercel-labs/agent-skills 的 web-design-guidelines）。Use for UI, UX and accessibility review.
---

# 界面质量审查

读用户指定的文件（没指定就问），逐类对照下面的规则，按文件分组输出。这是只读审查，用户同意后再改。

## 规则

**可访问性**：纯图标按钮要有 `aria-label`；表单控件要有 `<label>` 或 `aria-label`；动作用 `<button>`、跳转用 `<a>`，不要 `<div onClick>`；图片要有 `alt`（装饰图 `alt=""`），装饰图标 `aria-hidden="true"`；异步提示（toast、校验结果）用 `aria-live="polite"`；先用语义化 HTML 再考虑 ARIA；标题层级连续并提供跳到主内容的链接；有意义的媒体提供字幕或文字说明。

**焦点**：可交互元素要有可见的焦点样式；不要只写 `outline: none` 而不给替代；用 `:focus-visible` 而不是 `:focus`；复合控件用 `:focus-within`；吸顶栏和浮层不能盖住当前焦点元素。

**表单**：输入框要有 `autocomplete` 和有意义的 `name`；用正确的 `type` 和 `inputmode`；**不要禁止粘贴**；label 可点击；邮箱、验证码、用户名关掉拼写检查；复选框和单选框的文字和控件是同一个点击区域；提交按钮在请求开始前保持可点，请求中显示加载；错误显示在字段旁边，提交时聚焦到第一个错误；有未保存修改时离开前提醒。

**动画**：尊重 `prefers-reduced-motion`；只动 `transform` 和 `opacity`；不写 `transition: all`；设对 `transform-origin`；动画可以被用户操作打断；超过 5 秒的自动播放要能暂停。

**排版**：用省略号字符 `…`；加载文字以 `…` 结尾；数字列用 `font-variant-numeric: tabular-nums`；标题用 `text-wrap: balance`；单位和数字之间用不换行空格。

**内容**：容器能处理超长文本（截断、行数限制或断词）；flex 子元素加 `min-w-0` 才能截断；空字符串、空数组有空状态；按短、中、超长三种用户输入考虑。

**图片**：`<img>` 写明宽高防止布局偏移；首屏以下 `loading="lazy"`；首屏关键图 `fetchpriority="high"`。

**性能**：超过 50 项的列表要虚拟化；渲染中不读布局（`getBoundingClientRect`、`offsetHeight` 等）；DOM 读写分批不交错；受控输入每次按键要便宜；CDN 域名加 `preconnect`；关键字体 `preload` 并 `font-display: swap`；用静音循环视频代替 GIF。

**导航和状态**：筛选、标签页、分页、展开状态反映在 URL 里，可以深链接；链接用 `<a>`，支持 Ctrl/Cmd 点击和中键；破坏性操作要确认或可撤销，不能立即生效。

**触摸**：`touch-action: manipulation`；弹窗和抽屉里 `overscroll-behavior: contain`；拖拽时禁止选中文字；手势操作要有点击和键盘替代；移动端慎用 `autoFocus`。

**布局和主题**：全屏布局用 `env(safe-area-inset-*)` 避开刘海；避免多余的滚动条；布局用 flex/grid 而不是 JS 测量；深色主题在 `<html>` 上设 `color-scheme: dark`，`theme-color` 和背景一致，原生 `<select>` 显式设前景背景色。

**国际化**：日期、数字、货币用 `Intl.*`，不手写格式；按 `Accept-Language`/`navigator.languages` 判断语言，不按 IP；品牌名和代码标识加 `translate="no"`。

**水合安全**：带 `value` 的输入要有 `onChange`，否则用 `defaultValue`；日期时间渲染防止服务端和客户端不一致。

**交互状态和文案**：按钮和链接有 hover 反馈，hover/active/focus 比常态更醒目；按钮文字具体（"保存 API 密钥"而不是"继续"）；错误信息说明怎么解决，不只说出了什么错。

## 必报的反模式

禁用缩放（`user-scalable=no`、`maximum-scale=1`）、阻止粘贴、`transition: all`、去掉 outline 又不给焦点样式、没有 `<a>` 的点击跳转、带点击事件的 `div`/`span`、没写尺寸的图片、不虚拟化的大数组 `.map()`、没有 label 的输入框、没有 `aria-label` 的图标按钮、手写的日期数字格式、没理由的 `autoFocus`、只能靠手势完成的操作。

## 输出格式

按文件分组，每条一行，`文件:行 - 问题`，修法不明显时加一句修法。没有问题的文件写 `✓ 通过`。不写开场白。

## 来源

提炼自 Vercel 的 Web Interface Guidelines，取自 [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) 的 `skills/web-design-guidelines`（MIT，规范原文在 [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines)），用中文重写，中文文案规则按中文习惯调整。
