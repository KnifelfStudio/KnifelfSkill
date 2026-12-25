---
name: kkfrontend-components
description: React component composition patterns instead of boolean-prop sprawl. Use when designing component APIs or refactoring components with too many props.
---

# React component composition

Goal: component APIs stay manageable as requirements grow. Consistent with the seven-step ladder: don't pre-abstract a single-use component; apply these once a second/third variant appears and boolean props pile up.

## 1. Architecture (high)

- **Don't customize behavior with boolean props.** `<Composer isThread isEditing showAttachments />` combinations double with each prop. Use composition: callers assemble the parts they need.
- **Complex components as compound components**: parent shares state via context; children (`Composer.Input`, `Composer.Submit`) own one piece each; callers compose and arrange freely.

## 2. State management (medium)

- **Only the Provider knows how state is managed**: children read/write via one interface, agnostic to `useState`, global store or server sync. Swapping implementations leaves children untouched.
- **Context interface in three parts**: `state` (data), `actions` (operations), `meta` (refs, config, etc.), easing swaps and tests.
- **Lift sibling-shared state into the Provider**; don't sync siblings via refs or callbacks.

## 3. Implementation patterns (medium)

- **Explicit variant components over boolean modes**: `<ThreadComposer />`, `<EditComposer />` each compose their parts; more readable and testable than one big component with a `mode` switch.
- **Compose with children, not render props like `renderHeader`**; use render props only to pass child data back to the caller.

## 4. React 19 (React 19+ only)

On React 18 and below keep `forwardRef` and `useContext`.

- No `forwardRef`; pass `ref` as a normal prop.
- `use(Context)` instead of `useContext(Context)`; it also works in conditionals.

## Testing

One behavior test per composed variant (Testing Library, query by role and text); no tests per boolean-prop combination — the lean-tests payoff.

## Sources

Distilled from [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/composition-patterns` (Vercel, MIT); rewritten.
