# 第三方来源说明

KnifelfSkill 的文字是重新编写的内容（技能和规范正文为精简英文）。核心技能借鉴了 Superpowers 和 Ponytail 的思路，代码图谱借鉴了 codegraph 的思路；平台扩展包和界面扩展包里的专项技能提炼自下面这些开源技能仓库：保留了原作的规则分类和要点，重写、删减并按 KnifelfSkill 的流程整理，没有整段复制原文。每个专项技能的末尾都注明了具体出处。

| 来源 | 版权 | 许可 | 用在 |
|------|------|------|------|
| [obra/superpowers](https://github.com/obra/superpowers) | Copyright (c) 2025 Jesse Vincent | MIT | 核心流程技能的思路 |
| [colbymchenry/codegraph](https://github.com/colbymchenry/codegraph) | Copyright (c) 2026 Colby Mchenry | MIT | `ks-locate` 和 `ksgraph.js` 的思路（预建符号索引、一次查询返回源码、引用和影响面、增量更新）；代码为重新编写，没有复制 |
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | Copyright (c) 2026 DietrichGebert | MIT | 七步阶梯、强度档位、审查和审计、技术债约定的思路 |
| [android/skills](https://github.com/android/skills) | Copyright Google LLC | Apache-2.0（全文见 `licenses/Apache-2.0.txt`） | `ks-android-*` |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | Vercel（仓库没有 LICENSE 文件，README 和各技能的 frontmatter 声明 MIT） | MIT | `ks-frontend-*` |
| [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) | Vercel | MIT | `ks-frontend-ui-review`（agent-skills 里的 web-design-guidelines 打包的就是这份规范） |
| [supabase/agent-skills](https://github.com/supabase/agent-skills) | Copyright (c) 2026 Supabase | MIT | `ks-backend-postgres` |
| [wshobson/agents](https://github.com/wshobson/agents) | Copyright (c) 2024 Seth Hobson | MIT | `ks-backend-api` |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Copyright (c) 2024 Next Level Builder | MIT | `ks-ui`、`ks-ui-review`、`ks-ui-style`（规则、反模式、风格和品类表；`ksui.js` 为重新编写，没有复制原作的 Python 脚本和 CSV 数据） |
| [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill) | Copyright (c) 2026 Paul Hudson | MIT | `ks-ios-swiftui`、`ks-ios-design` |
| [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill) | Copyright (c) 2026 Antoine van der Lee | MIT | `ks-ios-swiftui` |
| [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) | Copyright (c) 2026 Antoine van der Lee | MIT | `ks-ios-concurrency` |

关于 Apache-2.0 来源的修改说明：`ks-android-*` 技能是对 android/skills 相应技能的精简改写和提炼，删去了原作的脚本、参考文件和原文，并加入了 KnifelfSkill 的流程衔接。

MIT 许可的条款（适用于上表中标为 MIT 的来源，版权归各自作者）：

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
