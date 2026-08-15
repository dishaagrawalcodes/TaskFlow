# Test & Coverage Summary

Generated with `npm run coverage` (`jest --coverage`).

```
PASS tests/tasks.routes.test.js
PASS tests/taskService.test.js
PASS tests/tasks.assign.test.js
PASS tests/validators.test.js
-----------------|---------|----------|---------|---------|-------------------
File             | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-----------------|---------|----------|---------|---------|-------------------
All files        |    97.5 |    96.66 |   93.54 |   97.24 |
 src             |   69.23 |       75 |       0 |   69.23 |
  app.js         |   69.23 |       75 |       0 |   69.23 | 10-11,17-18
 src/routes      |     100 |    95.83 |     100 |     100 |
  tasks.js       |     100 |    95.83 |     100 |     100 | 20
 src/services    |     100 |    95.65 |     100 |     100 |
  taskService.js |     100 |    95.65 |     100 |     100 | 24
 src/utils       |     100 |      100 |     100 |     100 |
  validators.js  |     100 |      100 |     100 |     100 |
-----------------|---------|----------|---------|---------|-------------------

Test Suites: 4 passed, 4 total
Tests:       76 passed, 76 total
Snapshots:   0 total
```

**Overall: 97.5% statements / 96.66% branches / 93.54% functions / 97.24%
lines** — clears the 80% target comfortably.

## What's not covered, and why that's fine

- **`app.js` lines 10-11, 17-18** — the global Express error-handling
  middleware and the `app.listen(...)` startup block. Neither is exercised
  by Supertest (Supertest talks to the app in-process without actually
  binding a port, and nothing in this app currently calls `next(err)` to
  reach the error middleware). Covering the error handler would need a route
  that deliberately throws; see "what I'd test next" in `SUBMISSION_NOTES.md`.
- **`tasks.js` line 20** — the `parseInt(page) || 1` fallback only fires
  when `page` is present but not parseable as a positive number while
  `limit` is a normal value; my pagination tests cover the common "one
  param given" and "both given" cases but not that specific malformed-page
  combination.
- **`taskService.js` line 24** — `counts[t.status] !== undefined` guards
  against a task whose `status` isn't one of `todo`/`in_progress`/`done`.
  In practice `validateCreateTask`/`validateUpdateTask` make that
  unreachable through the public API, so I left it as a known,
  low-value-to-test defensive branch rather than writing a test that pokes
  at internal state to force it.

## Two tests are intentionally failing (`it.failing`)

`tests/taskService.test.js` contains two tests marked `test.failing` /
`it.failing`. These encode the *expected* (bug-free) behavior for Bug #1
(`getByStatus` substring match) and Bug #3 (`completeTask` resetting
priority) from `BUGS.md`. Both bugs were deliberately left unfixed (per the
assignment: "you don't have to fix them all"), so Jest expects these two
tests to fail — if either ever starts passing, that's Jest's own way of
telling us the underlying bug has since been fixed and the test can be
promoted to a normal `it()`. They still count in the "76 passed" total
above because Jest treats a correctly-failing `it.failing` as a pass.
