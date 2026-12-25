---
name: kkfrontend
description: "Web frontend help: React/Next.js speed, UI quality, component APIs. Use for any React, Next.js, Vue, Svelte, Angular or CSS work; routes to the right specialist skill."
---

# Frontend pack entry

Follow the general skills (kkclarify, kkplan, kktdd, kkdebug, kkverify, kkreview). This covers frontend specifics and when to switch to a specialist skill. Existing project conventions win.

## Specialist skills

| Situation | Load |
|------|------|
| React/Next.js data fetching, bundle size, first paint, re-render perf | `kkfrontend-react-perf` |
| Writing pages: accessibility, forms, motion, i18n and other UI quality | `kkfrontend-ui-review` |
| Reviewing pages | `kkui-review` if installed (it includes `kkfrontend-ui-review`), otherwise `kkfrontend-ui-review` |
| Growing component props, designing a component library or component API | `kkfrontend-components` |

## Check first

`package.json` framework, build tool (Vite, Next, Webpack), package manager (by lockfile: pnpm, yarn, npm, bun), framework and library versions, state management, data fetching, styling (CSS Modules, Tailwind, CSS-in-JS), component library, and existing components and hooks. Follow existing choices; use the project's package manager.

## Locating code

Use `kklocate` kkgraph. Common entries:

- **Pages**: file routing (Next.js `app/**/page.tsx`, `pages/`) by path; route tables (`<Route path=`, `createBrowserRouter`) via `explore "/that/path"`.
- **UI text**: `explore "that text"`; with i18n, find the key first, then `explore "key"` for the component.
- **Components**: `explore ComponentName` for definition and users; follow references up to parents; CSS classes via literal `explore "class-name"`.
- **State/requests**: `explore` the store, hook (`useXxx`) or API path to find components reading/writing it.

## Seven-step ladder, frontend

- Platform first: native form validation, `<dialog>`, `<details>`, CSS (`:has()`, container queries, `gap`), `Intl` formatting, `fetch`, `URLSearchParams`, `structuredClone`.
- Project component library > native controls > newly installed library.
- No dependency for a few lines (date formatting, deep clone, debounce: check platform and existing deps first).
- Don't store values derivable from existing state; no global state without a sharing need.

## TDD and lean tests

- Pure logic (formatting, validation, transforms): unit tests in the runner the project has (Vitest, Jest, `node:test`), table-driven: one table (`it.each` or a loop) covering all edges.
- Components: Testing Library, query as users perceive (`getByRole`, `getByLabelText`), assert what users see; don't test internal state or implementation.
- Network: intercept at the network layer (MSW etc.); don't mock your own fetch wrapper.
- E2E (Playwright, Cypress) only for a few critical flows, e.g. login, checkout.
- Snapshots only for small, truly stable output; never whole pages.

## Debugging

- First read the full browser console error and Network request/response, then framework devtools.
- Hydration mismatch (SSR): find where server and client output differ — usually time, randomness, `window` checks.
- Styles: inspect computed styles and cascade source in devtools; don't fix with `!important`.
- Prod-build-only: check env vars, tree-shaking, code splitting, caching.

## Verify commands

Run scripts actually in `package.json`; exit code decides:

```bash
pnpm test        # or npm test / yarn test, per lockfile
pnpm lint
pnpm typecheck   # or tsc --noEmit
pnpm build
```

Changed UI: open it in a browser and state which pages and states you checked.

## Extra review checks

UI changes: one review, started from `kkui-review` if installed (visual style, AI look, plus `kkfrontend-ui-review`'s rules in the same report), otherwise from `kkfrontend-ui-review`.

Check React code against the first two categories of `kkfrontend-react-perf` (request waterfalls, bundle size). Also check: request races (later request resolves first), index as list key, APIs available in the project's declared browsers, loading/empty/error states all handled.

## Security floor (frontend)

- Never render untrusted content via `innerHTML`, `dangerouslySetInnerHTML`, `v-html`; sanitize first if unavoidable.
- No secrets in frontend code or env vars prefixed `VITE_`, `NEXT_PUBLIC_`.
- Prefer HttpOnly cookies for tokens; state the risk if using localStorage.
- External `target="_blank"` links: current browsers imply `noopener` (Chrome 88, Firefox 79, Safari 12.1); add it for older ones or `window.open`, and `noreferrer` only to hide the Referer; allowlist redirect targets from user input.
- Frontend validation is UX only; backend must validate again.

## Sources

Specialist skills distilled from [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) (Vercel, MIT); each skill cites its exact source at the end.
