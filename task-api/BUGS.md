# Bug Report

Found by writing tests against the documented/expected behavior of each
endpoint and function, then running the suite. All four bugs below showed up
as real test failures before any fix was applied (see git history / the
`it.failing` tests in `tests/taskService.test.js` for the two left unfixed).

---

## Bug #1 — `getByStatus` substring-matches instead of exact-matching

**Where:** `src/services/taskService.js`, `getByStatus`
```js
const getByStatus = (status) => tasks.filter((t) => t.status.includes(status));
```

**Expected:** `GET /tasks?status=X` returns only tasks whose status is
*exactly* `X`.

**Actual:** `String.prototype.includes()` is a substring check, not
equality. `'done'.includes('on')` is `true`, so `?status=on` incorrectly
returns `done` tasks. Any status value that happens to be a substring of
another valid status will over-match.

**How discovered:** Unit test `getByStatus does not substring-match an
unrelated status value` (`tests/taskService.test.js`) — querying `'on'`
against a `done` task returns 1 result instead of 0.

**Fix:** Use exact equality:
```js
const getByStatus = (status) => tasks.filter((t) => t.status === status);
```
**Status:** Not fixed (documented only, per assignment instructions — pick
one to fix). Test is marked `it.failing` so the suite documents it without
blocking CI.

---

## Bug #2 — `getPaginated` off-by-one skips the first page of results

**Where:** `src/services/taskService.js`, `getPaginated`
```js
const getPaginated = (page, limit) => {
  const offset = page * limit;
  return tasks.slice(offset, offset + limit);
};
```

**Expected:** `GET /tasks?page=1&limit=10` (1-based paging, as used
everywhere else in the API and REST conventions generally) returns the
first 10 tasks.

**Actual:** `offset = page * limit` means `page=1` produces `offset=10`,
skipping the actual first page entirely. `page=1` and `page=2` both point
past the true first page; there is no way to request the first 10 items at
all through the public API.

**How discovered:** Both the unit test (`getPaginated` describe block) and
the integration test `GET /tasks paginates results` failed: requesting page
1 of 15 seeded tasks returned tasks 11–15 instead of tasks 1–10.

**Fix:** Use `(page - 1) * limit`, and guard against non-positive
`page`/`limit` values (e.g. `?page=0` or `?page=abc` → `NaN`):
```js
const getPaginated = (page, limit) => {
  const safePage = page > 0 ? page : 1;
  const safeLimit = limit > 0 ? limit : 10;
  const offset = (safePage - 1) * safeLimit;
  return tasks.slice(offset, offset + safeLimit);
};
```
**Status:** ✅ Fixed. Tests updated to assert the correct page contents.

---

## Bug #3 — `completeTask` silently resets `priority` to `'medium'`

**Where:** `src/services/taskService.js`, `completeTask`
```js
const completeTask = (id) => {
  const task = findById(id);
  if (!task) return null;

  const updated = {
    ...task,
    priority: 'medium',
    status: 'done',
    completedAt: new Date().toISOString(),
  };
  ...
};
```

**Expected:** Completing a task changes its `status` and `completedAt`. Its
`priority` (which reflects how important the task *was*) shouldn't change
just because it got finished.

**Actual:** `priority: 'medium'` is hard-coded into the completion update,
so a `high`-priority task quietly becomes `medium`-priority the moment it's
marked done. Nothing in the spec calls for this, and there's no comment
explaining it as intentional — it reads like a copy-paste leftover or a
stray default value.

**How discovered:** Unit test `completeTask preserves the original priority
when completing a task` — created a `high` priority task, called
`completeTask`, and got back `priority: 'medium'`.

**Fix:** Drop the `priority` override and only touch the fields that are
actually meant to change:
```js
const updated = {
  ...task,
  status: 'done',
  completedAt: new Date().toISOString(),
};
```
**Status:** Not fixed (documented only). Test marked `it.failing`.

---

## Bug #4 — `update()` lets a client overwrite immutable fields (`id`, `createdAt`)

**Where:** `src/services/taskService.js`, `update`
```js
const update = (id, fields) => {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return null;

  const updated = { ...tasks[index], ...fields };
  tasks[index] = updated;
  return updated;
};
```
and `src/utils/validators.js`, `validateUpdateTask` — which only checks
`title` / `status` / `priority` / `dueDate` and doesn't reject unknown or
disallowed keys.

**Expected:** `PUT /tasks/:id` can change a task's mutable fields
(`title`, `description`, `status`, `priority`, `dueDate`), but a client
should never be able to change the task's `id` or its `createdAt` timestamp
by including those keys in the request body.

**Actual:** `update()` does an unguarded object spread of the entire request
body onto the existing task. Sending `PUT /tasks/:id` with
`{ "id": "something-else" }` in the body silently renames the task's `id`.
Because the array index doesn't change, the task becomes unreachable at its
original id (`findById(oldId)` returns `undefined`), while still living at
the same array slot under a new id. `createdAt` can be rewritten the same
way. This is a data-integrity bug — small blast radius here since there's
no auth/multi-tenant model, but the pattern (spreading a raw request body
onto a persisted record with no allow-list) is a classic source of mass-
assignment bugs.

**How discovered:** Unit tests `update does not allow the task id to be
overwritten via the update payload` and `...createdAt to be overwritten...`
— both failed against the original code, confirming the id/timestamp could
be clobbered via a normal `PUT` request.

**Fix:** Strip immutable fields before merging:
```js
const IMMUTABLE_FIELDS = ['id', 'createdAt'];

const update = (id, fields) => {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return null;

  const safeFields = { ...fields };
  IMMUTABLE_FIELDS.forEach((field) => delete safeFields[field]);

  const updated = { ...tasks[index], ...safeFields };
  tasks[index] = updated;
  return updated;
};
```
**Status:** ✅ Fixed (this is the bug picked for Part B — chosen over #2
because it's a data-integrity/mass-assignment issue rather than a purely
cosmetic pagination bug, and the same unguarded-spread pattern is worth
flagging before this goes anywhere near production). Note: I additionally
fixed Bug #2 (pagination) since a broken `page` query parameter is a
very visible, easy user-facing break and the fix was one line — but the
"picked bug" for the write-up is #4.

---

## Minor / non-code note

`README.md`'s task-shape table documents `status` as
`pending | in-progress | completed`, but `src/utils/validators.js` actually
enforces `todo | in_progress | done` (and the running server behaves
accordingly). Not a code bug — just a documentation/spec inconsistency
worth flagging before this ships, since anyone integrating against the
README's schema would send invalid values and get 400s.
