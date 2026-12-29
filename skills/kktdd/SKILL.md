---
name: kktdd
description: "TDD with few, sharp tests. Use when a project has no test setup, code is hard to test, or the user asks for TDD."
---

# Test-driven development

## Iron law

**No production code without a failing test first.**

Wrote the implementation first? Delete it and start from the test. Don't keep it "for reference"; you'll copy it.

## Red → green → refactor

1. **Red**: write one minimal test for one behavior, named for the behavior, e.g. "empty list returns 0".
2. **Watch it fail**: run it. It must fail (not error), because the feature is missing, not a typo. Passing immediately means you're testing existing behavior; fix the test.
3. **Green**: least code to pass. No options or features the test doesn't demand; follow the seven-step ladder.
4. **Watch it pass**: this test and the rest of its module pass, output clean. The full suite comes once, at the end (core rules section 5).
5. **Refactor**: only when all green: dedupe, rename, extract. No new behavior.
6. Next behavior, back to 1.

## Lean tests

Stop the most bugs with the least test code:

- **One behavior per test**. "and" in the name: split it.
- **Table-driven edges**: empty, zero, one, last, both sides of a limit, invalid input in one table, one looping test; not ten copy-pasted tests.
- **Test public behavior**, not private functions or internal call order. A behavior-preserving refactor shouldn't change a test line.
- **Don't mock what can run for real**: mock only slow or nondeterministic deps like network, time, randomness.
- **Allocate by risk**: branches, parsing, money, security, data writes must be tested; every bug fix needs a reproducing test first. Copy text, pure renames, config changes need none.
- **Delete duplicate tests**: two tests catching the same failure → keep one.
- New project without a test framework: use the built-in one (`node:test`, Python `unittest`, `go test`, `cargo test`, Swift Testing or XCTest). No built-in one (JVM, Android): the ecosystem's default such as JUnit, and tell the user it's a new dependency.

## Excuses

| Excuse | Reality |
|------|------|
| "Too simple to test" | Simple code breaks too; its test is just as simple. |
| "Implement now, test later" | A test that has never failed doesn't show it can catch the bug. |
| "I tested it by hand" | Manual checks leave no record and won't rerun next change. |
| "Deleting written code is wasteful" | The time is spent; untrustworthy code is the waste. |
| "This is hard to test" | Often a sign the design is hard to use too; look there first. |
| "Tests add lots of code" | Use tables; one test covers a whole set of edges. |
| "Existing code has no tests" | Add tests wherever you change it. |

## Exceptions

Only with user consent: throwaway prototypes, generated code, pure config files.

## Self-check before done

- Every new function or branch has a test?
- Every test seen failing?
- All green, no warnings?
- Duplicates in test code that could become one table?
